import Foundation
import WebKit

/// Answers the web view's requests for app://hourglass/ from the app's bundle. What is answered is
/// WebFiles' to say; this hands it over.
@MainActor
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL

    init(root: URL = WebFiles.root) {
        self.root = root
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(CocoaError(.fileNoSuchFile))
            return
        }
        // The files are small and on the phone: read at once, the task is over before this returns,
        // and no answer can reach a task that was stopped.
        let answer = WebFiles.answer(to: url, from: root)
        urlSchemeTask.didReceive(answer.response)
        urlSchemeTask.didReceive(answer.body)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {
        // Nothing is ever under way here (above).
    }
}
