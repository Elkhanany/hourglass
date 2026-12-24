import UIKit
import WebKit

/// The app's one screen: a web view that shows the bundled page and nothing else.
@MainActor
final class WebShell: UIViewController {
    /// The Info.plist key that says whether Safari's Web Inspector may look in: "YES" or "NO", from
    /// the build setting HOURGLASS_INSPECTABLE.
    static let inspectableKey = "HourglassInspectable"

    let bridge: Bridge
    let webView: WKWebView

    private var look = Look.atLaunch
    private var reloads = ReloadGuard()
    private var note: StoppedNote?

    /// The glass of a quick action that no page has taken yet, in ms: the next load asks for it.
    private var waitingMs: Int?
    /// The load that asks for it.
    private var waitingLoad: WKNavigation?

    /// `quickActionMs` is the glass of the quick action that opened the app, if one did.
    init(settings: SettingsMirror = SettingsMirror(), quickActionMs: Int? = nil) {
        let bridge = Bridge(settings: settings)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = WKWebsiteDataStore.default()   // (kept between launches)
        configuration.allowsInlineMediaPlayback = true
        configuration.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: Origin.scheme)
        bridge.install(on: configuration.userContentController)

        self.bridge = bridge
        self.waitingMs = quickActionMs
        self.webView = WKWebView(frame: .zero, configuration: configuration)
        super.init(nibName: nil, bundle: nil)

        bridge.webView = webView
        bridge.onLook = { [weak self] look in self?.show(look) }
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isInspectable = WebShell.isInspectable
        webView.allowsLinkPreview = false   // (a preview would load the address in the app)
    }

    required init?(coder: NSCoder) {
        fatalError("WebShell is made in code")
    }

    private static var isInspectable: Bool {
        return Bundle.main.object(forInfoDictionaryKey: inspectableKey) as? String == "YES"
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // The page fills the screen and keeps clear of the safe areas itself (viewport-fit=cover).
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.isOpaque = false   // (its own background shows until the page is drawn, never white)
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        fill(webView)
        show(look)
        loadPage()
    }

    /// Lays a view over the whole screen.
    private func fill(_ child: UIView) {
        NSLayoutConstraint.activate([
            child.topAnchor.constraint(equalTo: view.topAnchor),
            child.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            child.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            child.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
    }

    private func loadPage() {
        if let durationMs = waitingMs {
            waitingLoad = webView.load(URLRequest(url: QuickAction.address(durationMs: durationMs)))
        } else {
            waitingLoad = nil
            webView.load(URLRequest(url: Origin.url))
        }
    }

    // MARK: Quick actions

    /// A Home Screen quick action with the app open (bridge design 5.4). The page that runs is told, and
    /// is not loaded again. Where none runs (it has not started yet, its process has ended, or the note
    /// is shown), the page is loaded with the glass in its address, as at a launch from the item.
    func quickAction(durationMs: Int) {
        waitingMs = durationMs
        guard note == nil else {
            tryAgain()
            return
        }
        bridge.quickAction(durationMs: durationMs) { [weak self] heard in
            guard let self = self else { return }
            if heard {
                self.waitingMs = nil
            } else {
                self.waitingMs = durationMs
                if self.note == nil { self.loadPage() }   // (the note's "Try again" loads it otherwise)
            }
        }
    }

    // MARK: The look

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return look.statusBarStyle
    }

    private func show(_ look: Look) {
        self.look = look
        view.backgroundColor = look.backgroundColor
        webView.backgroundColor = look.backgroundColor
        webView.scrollView.backgroundColor = look.backgroundColor
        webView.underPageBackgroundColor = look.backgroundColor
        setNeedsStatusBarAppearanceUpdate()
    }

    // MARK: Going away and coming back

    /// The scene is in the background. The system is asked for the moment the page needs for its last
    /// word. Each time away has a task of its own, and one closure that ends it, handed to two places:
    /// the system calls it when the time is up, the bridge when the page has answered. The first call
    /// ends the task and the second does nothing. A late answer cannot end the next one's, and the
    /// task is ended though the shell be gone.
    func wentAway() {
        var task = UIBackgroundTaskIdentifier.invalid
        let end: @MainActor @Sendable () -> Void = {
            guard task != .invalid else { return }
            UIApplication.shared.endBackgroundTask(task)
            task = .invalid
        }
        task = UIApplication.shared.beginBackgroundTask(withName: "wentAway", expirationHandler: end)
        bridge.wentAway(done: end)
    }

    /// The scene is active.
    func cameBack() {
        bridge.cameBack()
    }

    // MARK: A page that stopped

    private func showNote() {
        guard note == nil else { return }
        let note = StoppedNote(look: look) { [weak self] in self?.tryAgain() }
        note.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(note)
        fill(note)
        self.note = note
    }

    private func tryAgain() {
        note?.removeFromSuperview()
        note = nil
        reloads = ReloadGuard()
        loadPage()
    }
}

extension WebShell: WKNavigationDelegate {
    /// The page's own origin is loaded, its own reloads too (bridge design 4.5). A link out is
    /// refused here and handed to the system; anything else is refused.
    /// (The Objective-C name is written out: a near miss of the Swift one would compile, and never be called.)
    @objc(webView:decidePolicyForNavigationAction:decisionHandler:)
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        switch Origin.destination(of: url) {
        case .page:
            decisionHandler(.allow)
        case .system:
            decisionHandler(.cancel)
            UIApplication.shared.open(url)
        case .nowhere:
            decisionHandler(.cancel)
        }
    }

    /// The page has loaded, its scripts have run: the glass in its address is taken, and a later load is a plain one.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let load = waitingLoad, navigation === load else { return }
        waitingLoad = nil
        waitingMs = nil
    }

    /// The system ended the page's process: load the page again (it saved its glass), but not for
    /// ever (#91). A reload is a launch for the page: what follows a first load must follow it too (#98).
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if reloads.allowsReload(at: Date()) {
            loadPage()
        } else {
            showNote()
        }
    }
}

extension WebShell: WKUIDelegate {
    /// The page asked for a new window, and is never given one. A link out goes to the system. (One
    /// that was refused above does not come here, so no address is opened twice.)
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, Origin.destination(of: url) == .system {
            UIApplication.shared.open(url)
        }
        return nil
    }

    // The answer to the page's request for motion comes with #98. Until then the system asks.
}
