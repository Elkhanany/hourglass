import UIKit
import WebKit
import XCTest
@testable import Hourglass

/// The staged page in a web view of its own, served by the app's scheme handler. Its storage is
/// thrown away with it: the page starts Real sand where it can, and must leave nothing behind.
/// It has no bridge, so the page takes itself for the web app.
@MainActor
final class TestPage: NSObject, WKNavigationDelegate {
    /// What went wrong, in words for the job's log.
    struct Trouble: Error, CustomStringConvertible {
        let description: String
    }

    /// What a call gave: a box, so that a late answer has somewhere to go.
    private final class Answer {
        var result: Result<Any, any Error>?
    }

    let webView: WKWebView
    private var loaded: XCTestExpectation?
    private var trouble: String?

    /// `startScript` runs in the page before the page's own scripts.
    init(frame: CGRect = CGRect(x: 0, y: 0, width: 390, height: 844), startScript: String? = nil) {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = WKWebsiteDataStore.nonPersistent()
        configuration.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: Origin.scheme)
        if let source = startScript {
            configuration.userContentController.addUserScript(
                WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        webView = WKWebView(frame: frame, configuration: configuration)
        super.init()
        webView.navigationDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never   // (as WebShell has it)
    }

    /// Loads the origin, or another address of it, over the app's own screen: a page in no window counts as hidden, and draws nothing.
    func load(_ address: URL = Origin.url, seconds: TimeInterval) throws {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        if let window = scenes.flatMap({ $0.windows }).first {
            webView.frame = window.bounds
            window.addSubview(webView)
        }
        let loaded = XCTestExpectation(description: "the page has loaded")
        self.loaded = loaded
        webView.load(URLRequest(url: address))
        let outcome = XCTWaiter().wait(for: [loaded], timeout: seconds)
        self.loaded = nil
        if let trouble = trouble { throw Trouble(description: trouble) }
        guard outcome == .completed else { throw Trouble(description: "the page had not loaded after \(Int(seconds)) s") }
    }

    /// Runs the body of an async function in the page, and gives what it returns (never undefined: return something).
    func run(_ body: String, arguments: [String: Any] = [:], seconds: TimeInterval) throws -> Any {
        do {
            return try TestPage.run(body, in: webView, arguments: arguments, seconds: seconds)
        } catch {
            if let trouble = trouble { throw Trouble(description: trouble) }
            throw error
        }
    }

    /// The same in any web view, so also in the app's own.
    static func run(_ body: String, in webView: WKWebView, arguments: [String: Any] = [:], seconds: TimeInterval) throws -> Any {
        let answered = XCTestExpectation(description: "the page has answered")
        let answer = Answer()
        webView.callAsyncJavaScript(body, arguments: arguments, in: nil, in: .page) { result in
            answer.result = result
            answered.fulfill()
        }
        _ = XCTWaiter().wait(for: [answered], timeout: seconds)
        guard let result = answer.result else {
            throw Trouble(description: "the page had not answered after \(Int(seconds)) s")
        }
        switch result {
        case .success(let value):
            return value
        case .failure(let error):
            throw Trouble(description: "the page's script failed: \(error)")
        }
    }

    /// Takes the page off the screen and stops it.
    func close() {
        webView.navigationDelegate = nil
        webView.stopLoading()
        webView.removeFromSuperview()
    }

    private func end(_ trouble: String?) {
        if let trouble = trouble { self.trouble = trouble }
        loaded?.fulfill()
        loaded = nil
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        end(nil)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
        end("the page did not load: \(error)")
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        end("the page did not load: \(error)")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        end("the page's process ended")
    }
}
