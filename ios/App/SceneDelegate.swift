import UIKit

/// The scene: one window with the web view, and the app's going and coming told to it.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var shell: WebShell?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        // A quick action that opens the app comes here, and not to windowScene(_:performActionFor:) below.
        let quick = connectionOptions.shortcutItem.flatMap { QuickAction.durationMs(ofType: $0.type) }
        let shell = WebShell(quickActionMs: quick)
        let window = UIWindow(windowScene: windowScene)
        window.backgroundColor = Look.atLaunch.backgroundColor
        window.rootViewController = shell
        window.makeKeyAndVisible()
        self.shell = shell
        self.window = window
    }

    /// A quick action with the app already open. An item of a type the app does not know does nothing.
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem,
                     completionHandler: @escaping (Bool) -> Void) {
        guard let shell = shell, let durationMs = QuickAction.durationMs(ofType: shortcutItem.type) else {
            completionHandler(false)
            return
        }
        shell.quickAction(durationMs: durationMs)
        completionHandler(true)
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        shell?.wentAway()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        shell?.cameBack()
    }
}
