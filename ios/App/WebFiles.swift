import Foundation

/// The page's files in the app's bundle, and the answer to a request for one. Nothing here needs a
/// web view, so a unit test can call all of it.
enum WebFiles {
    /// A file as a request names it: its path in the web folder, and the content type it is sent as.
    struct File: Equatable {
        let path: String
        let contentType: String
    }

    /// The folder "web" of the app's bundle: the files staged by tools/ios/stage.js, their tree kept.
    static var root: URL {
        let resources = Bundle.main.resourceURL ?? Bundle.main.bundleURL
        return resources.appendingPathComponent("web", isDirectory: true)
    }

    /// The content types, by extension. The system is never asked: it may not know .mjs or .wgsl,
    /// and a module that is not sent as JavaScript does not load (#86).
    static let contentTypes: [String: String] = [
        "html": "text/html",
        "css": "text/css",
        "js": "text/javascript",
        "mjs": "text/javascript",
        "json": "application/json",
        "svg": "image/svg+xml",
        "png": "image/png",
        "md": "text/plain",
        "wgsl": "text/plain"
    ]

    /// The file an address asks for, or nil: another origin, a path that would leave the folder,
    /// or an extension that is not in the table. It does not look whether the file is there.
    static func file(for url: URL) -> File? {
        guard Origin.holds(url),
              let encoded = URLComponents(url: url, resolvingAgainstBaseURL: true)?.percentEncodedPath else { return nil }
        if encoded.isEmpty || encoded == "/" { return File(path: "index.html", contentType: "text/html") }
        guard encoded.hasPrefix("/") else { return nil }

        // Each part is decoded by itself, so an encoded slash or dot cannot make a new part.
        var parts: [String] = []
        for piece in encoded.dropFirst().split(separator: "/", omittingEmptySubsequences: false) {
            guard let part = String(piece).removingPercentEncoding,
                  !part.isEmpty, part != ".", part != "..",
                  !part.contains("/"), !part.contains("\\"), !part.contains("\0") else { return nil }
            parts.append(part)
        }
        guard let name = parts.last,
              let contentType = contentTypes[(name as NSString).pathExtension] else { return nil }
        return File(path: parts.joined(separator: "/"), contentType: contentType)
    }

    /// The whole answer to a request: 200 and the file, or 404 and no body. It is an HTTP answer
    /// because the page's fetch() calls one "ok" by its status.
    static func answer(to url: URL, from root: URL) -> (response: HTTPURLResponse, body: Data) {
        if let file = file(for: url),
           let body = FileManager.default.contents(atPath: root.appendingPathComponent(file.path).path) {
            return (response(url, status: 200, contentType: file.contentType, length: body.count), body)
        }
        return (response(url, status: 404, contentType: "text/plain", length: 0), Data())
    }

    private static func response(_ url: URL, status: Int, contentType: String, length: Int) -> HTTPURLResponse {
        let fields = [
            "Content-Type": contentType,
            "Content-Length": String(length),
            // The files change only with the app: nothing may answer for them from an older copy.
            "Cache-Control": "no-cache"
        ]
        return HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: fields)!
    }
}
