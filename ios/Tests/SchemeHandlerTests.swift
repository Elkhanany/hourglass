import WebKit
import XCTest
@testable import Hourglass

/// What the scheme handler answers (#86). The tests run in the app, so its bundle's folder "web" is
/// the one staged by tools/ios/stage.js.
final class SchemeHandlerTests: XCTestCase {
    /// One file of each extension the page has, and the content type it must be sent as.
    private static let samples: [(path: String, contentType: String)] = [
        ("index.html", "text/html"),
        ("styles.css", "text/css"),
        ("app.js", "text/javascript"),
        ("realsand/boot.mjs", "text/javascript"),
        ("manifest.json", "application/json"),
        ("icons/icon.svg", "image/svg+xml"),
        ("icons/icon-192.png", "image/png"),
        ("realsand/LICENSES.md", "text/plain"),
        ("realsand/shaders/prepare.wgsl", "text/plain")
    ]

    // MARK: The handler itself

    @MainActor
    func testOneFileOfEachExtensionIsSentWithItsContentType() throws {
        for sample in SchemeHandlerTests.samples {
            let task = try ask("app://hourglass/" + sample.path)
            let response = try XCTUnwrap(task.response as? HTTPURLResponse, sample.path + ": not an HTTP answer")
            XCTAssertEqual(response.statusCode, 200, sample.path)
            XCTAssertEqual(response.value(forHTTPHeaderField: "Content-Type"), sample.contentType, sample.path)
            XCTAssertFalse(task.body.isEmpty, sample.path + ": empty")
            XCTAssertEqual(task.steps, ["response", "body", "finished"], sample.path)
        }
    }

    @MainActor
    func testAMissingFileIsAnsweredWith404() throws {
        let task = try ask("app://hourglass/no-such-file.js")
        let response = try XCTUnwrap(task.response as? HTTPURLResponse, "not an HTTP answer")
        XCTAssertEqual(response.statusCode, 404)
        XCTAssertTrue(task.body.isEmpty)
        XCTAssertEqual(task.steps.last, "finished")
    }

    // MARK: What it answers with

    /// The samples above leave nothing out: a tenth extension among the staged files fails here.
    func testEveryStagedFileIsServed() throws {
        let root = WebFiles.root
        var extensions = Set<String>()
        for path in try stagedPaths() where path != "LICENSE" {
            extensions.insert((path as NSString).pathExtension)
            let answer = WebFiles.answer(to: try address("app://hourglass/" + path), from: root)
            XCTAssertEqual(answer.response.statusCode, 200, path)
            XCTAssertEqual(answer.body, FileManager.default.contents(atPath: root.appendingPathComponent(path).path), path)
        }
        XCTAssertEqual(extensions, Set(SchemeHandlerTests.samples.map { ($0.path as NSString).pathExtension }))
    }

    func testTheRootIsThePage() throws {
        let page = try XCTUnwrap(FileManager.default.contents(atPath: WebFiles.root.appendingPathComponent("index.html").path),
                                 "no index.html in the bundle's web folder: were the files staged before the build?")
        for text in ["app://hourglass/", "app://hourglass", "app://hourglass/?t=60", "app://hourglass/index.html"] {
            let answer = WebFiles.answer(to: try address(text), from: WebFiles.root)
            XCTAssertEqual(answer.response.statusCode, 200, text)
            XCTAssertEqual(answer.response.value(forHTTPHeaderField: "Content-Type"), "text/html", text)
            XCTAssertEqual(answer.body, page, text)
        }
    }

    func testAnUnknownExtensionIsRefused() throws {
        let folder = try makeFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        for name in ["notes.txt", "LICENSE", "PAGE.HTML"] {
            // (the file is there: it is the extension that is refused)
            try Data("words".utf8).write(to: folder.appendingPathComponent(name))
            let answer = WebFiles.answer(to: try address("app://hourglass/" + name), from: folder)
            XCTAssertEqual(answer.response.statusCode, 404, name)
            XCTAssertTrue(answer.body.isEmpty, name)
        }
    }

    func testAPathThatLeavesTheFolderIsRefused() throws {
        let folder = try makeFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let web = folder.appendingPathComponent("web", isDirectory: true)
        try FileManager.default.createDirectory(at: web.appendingPathComponent("sub", isDirectory: true), withIntermediateDirectories: true)
        try Data("outside".utf8).write(to: folder.appendingPathComponent("outside.html"))

        // (the file outside can be read: asked for from its own folder it is sent)
        let own = WebFiles.answer(to: try address("app://hourglass/outside.html"), from: folder)
        XCTAssertEqual(own.response.statusCode, 200)

        for path in ["../outside.html", "sub/../../outside.html", "%2e%2e/outside.html", "..%2foutside.html",
                     "sub%2f..%2f..%2foutside.html", "/outside.html"] {
            let answer = WebFiles.answer(to: try address("app://hourglass/" + path), from: web)
            XCTAssertEqual(answer.response.statusCode, 404, path)
            XCTAssertTrue(answer.body.isEmpty, path)
        }
    }

    func testAnotherOriginIsRefused() throws {
        for text in ["app://other/index.html", "app://hourglass:8080/index.html", "https://hourglass/index.html"] {
            XCTAssertNil(WebFiles.file(for: try address(text)), text)
        }
    }

    // MARK: Helpers

    @MainActor
    private func ask(_ text: String) throws -> RecordedTask {
        let task = RecordedTask(request: URLRequest(url: try address(text)))
        BundleSchemeHandler().webView(WKWebView(frame: .zero, configuration: WKWebViewConfiguration()), start: task)
        return task
    }

    private func address(_ text: String) throws -> URL {
        return try XCTUnwrap(URL(string: text), text)
    }

    /// The files of the bundle's web folder, as paths in it.
    private func stagedPaths() throws -> [String] {
        let root = WebFiles.root.path
        let paths = try FileManager.default.subpathsOfDirectory(atPath: root).filter { path in
            var isFolder: ObjCBool = false
            return FileManager.default.fileExists(atPath: root + "/" + path, isDirectory: &isFolder) && !isFolder.boolValue
        }
        XCTAssertFalse(paths.isEmpty, "the bundle's web folder is empty: were the files staged before the build?")
        return paths
    }

    private func makeFolder() throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }
}

/// A request that writes down what it is answered.
@MainActor
private final class RecordedTask: NSObject, WKURLSchemeTask {
    let request: URLRequest
    private(set) var response: URLResponse?
    private(set) var body = Data()
    private(set) var steps: [String] = []

    init(request: URLRequest) {
        self.request = request
        super.init()
    }

    func didReceive(_ response: URLResponse) {
        self.response = response
        steps.append("response")
    }

    func didReceive(_ data: Data) {
        body.append(data)
        steps.append("body")
    }

    func didFinish() {
        steps.append("finished")
    }

    func didFailWithError(_ error: any Error) {
        steps.append("failed: \(error)")
    }
}
