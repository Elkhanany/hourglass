import Foundation
import WebKit

/// The shell's half of the bridge (docs/design/bridge.md): the native mode object set before the
/// page's scripts, the one message handler, and the calls into the page.
@MainActor
final class Bridge: NSObject, WKScriptMessageHandler {
    /// The name the page looks for: window.webkit.messageHandlers.hourglass.
    static let handlerName = "hourglass"

    let settings: SettingsMirror
    let endSignal: EndSignal
    let haptics: Haptics

    /// Called with each look the page tells.
    var onLook: ((Look) -> Void)?

    /// The web view the calls go to.
    weak var webView: WKWebView?

    private weak var controller: WKUserContentController?
    private var isAway = false

    /// The end's signal and the haptics are the app's own unless a test gives others.
    init(settings: SettingsMirror, endSignal: EndSignal? = nil, haptics: Haptics? = nil) {
        let signal = endSignal ?? EndSignal()
        self.settings = settings
        self.endSignal = signal
        self.haptics = haptics ?? Haptics()
        super.init()
        signal.keep(bowlIsHeard: BowlSettings.isHeard(in: settings.kept))
        signal.onEndNear = { [weak self] at in self?.call(.endSignalled(at: at)) }
    }

    /// Sets the object and the handler on a web view's content controller, before its first load.
    func install(on controller: WKUserContentController) {
        self.controller = controller
        controller.add(self, name: Bridge.handlerName)
        setNativeMode()
    }

    /// The script that sets window.HourglassNative at every load. A user script holds the text it
    /// was made with, so a new one takes its place when the settings change: the page may load
    /// itself again, and is then given the latest. (It is the only user script the shell has.)
    private func setNativeMode() {
        guard let controller = controller else { return }
        controller.removeAllUserScripts()
        guard let source = NativeMode.current(settings: settings.kept).script else { return }
        controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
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
            endSignal.keep(bowlIsHeard: BowlSettings.isHeard(in: json))
            setNativeMode()
        }
    }

    // MARK: Shell to page

    /// The app went to the background. `done` is called once the page has answered, or could not, and
    /// the system has the end's notifications.
    func wentAway(done: @escaping @MainActor @Sendable () -> Void) {
        isAway = true
        call(.wentAway) { [weak self] in
            // (the page's last messages were posted before the call returned)
            if let self = self, self.isAway {
                self.endSignal.wentAway(done: done)
            } else {
                done()
            }
        }
    }

    /// The app is active again. An end the shell signalled is told first (bridge design 5.2).
    func cameBack() {
        isAway = false
        if let at = endSignal.cameBack() {
            haptics.endSignalled(at: at)
            call(.endSignalled(at: at))
        }
        call(.cameBack)
    }

    /// A Home Screen quick action, with the app open. `heard` is told whether a page was there to answer.
    func quickAction(durationMs: Int, heard: @escaping @MainActor @Sendable (Bool) -> Void) {
        guard let webView = webView else {
            heard(false)
            return
        }
        let call = PageCall.quickAction(durationMs: durationMs)
        webView.evaluateJavaScript(call.script) { answer, _ in
            heard((answer as? Bool) != nil)   // (true or false from the page; null or an error without one)
        }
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
