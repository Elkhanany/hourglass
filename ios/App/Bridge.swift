import Foundation
import WebKit

/// The shell's half of the bridge (docs/design/bridge.md): the native mode object set before the
/// page's scripts, the one message handler, the calls into the page, and the word that its safe areas
/// have changed.
@MainActor
final class Bridge: NSObject, WKScriptMessageHandler {
    /// The name the page looks for: window.webkit.messageHandlers.hourglass.
    static let handlerName = "hourglass"

    /// Tells the page to measure again when its safe areas change. The web view gives them to a page
    /// only after that page's first frame, and sends no event then (WebKit bug 191872): the page has
    /// laid its glass out without them by that time, over the clock and behind the panel. #safe holds
    /// them as its padding and is 0 by 0 without it, so its border box is what is watched.
    static let watchSafeAreas = """
        (function () {
          var safe = document.getElementById('safe');
          if (!safe || !window.ResizeObserver) return;
          new ResizeObserver(function () { window.dispatchEvent(new Event('resize')); }).observe(safe, { box: 'border-box' });
        })();
        """

    let settings: SettingsMirror
    let endSignal = EndSignal()
    let haptics = Haptics()

    /// Called with each look the page tells.
    var onLook: ((Look) -> Void)?

    /// The web view the calls go to.
    weak var webView: WKWebView?

    private weak var controller: WKUserContentController?
    private var isAway = false

    init(settings: SettingsMirror) {
        self.settings = settings
        super.init()
    }

    /// Sets the object and the handler on a web view's content controller, before its first load.
    func install(on controller: WKUserContentController) {
        self.controller = controller
        controller.add(self, name: Bridge.handlerName)
        setUserScripts()
    }

    /// The two scripts the shell runs at every load: the one that sets window.HourglassNative, before
    /// the page's own, and the one that watches the safe areas, once the document is there. A user
    /// script holds the text it was made with, so a new one takes its place when the settings change:
    /// the page may load itself again, and is then given the latest. (The old ones can only be taken
    /// away all together, so both are added again.)
    private func setUserScripts() {
        guard let controller = controller else { return }
        controller.removeAllUserScripts()
        if let source = NativeMode.current(settings: settings.kept).script {
            controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        controller.addUserScript(WKUserScript(source: Bridge.watchSafeAreas, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }

    // MARK: Page to shell

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == Bridge.handlerName, message.frameInfo.isMainFrame,
              let read = PageMessage.read(message.body) else { return }
        take(read)
    }

    func take(_ message: PageMessage) {
        switch message {
        case .session(let session):
            endSignal.keep(session)
        case .buzz(let pattern, let endAt):
            haptics.play(pattern: pattern, endAt: endAt)
        case .look(let look):
            onLook?(look)
        case .settings(let json):
            settings.keep(json)
            setUserScripts()
        }
    }

    // MARK: Shell to page

    /// The app went to the background. `done` is called once the page has answered, or could not.
    func wentAway(done: @escaping () -> Void) {
        isAway = true
        call(.wentAway) { [weak self] in
            // (the page's last messages were posted before the call returned)
            if let self = self, self.isAway { self.endSignal.wentAway() }
            done()
        }
    }

    /// The app is active again. An end the shell signalled is told first (bridge design 5.2).
    func cameBack() {
        isAway = false
        if let at = endSignal.cameBack() { call(.endSignalled(at: at)) }
        call(.cameBack)
    }

    /// Runs a call in the page. Nobody waits for its result.
    private func call(_ call: PageCall, then: (() -> Void)? = nil) {
        guard let webView = webView else {
            then?()
            return
        }
        webView.evaluateJavaScript(call.script) { _, _ in
            then?()
        }
    }
}
