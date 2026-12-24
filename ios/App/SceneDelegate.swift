import UIKit

/// The scene: one window with the web view, and the app's going and coming told to it.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var shell: WebShell?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        // A quick action that opens the app is read from connectionOptions here: #99.
        let shell = WebShell()
        let window = UIWindow(windowScene: windowScene)
        window.backgroundColor = Look.atLaunch.backgroundColor
        window.rootViewController = shell
        window.makeKeyAndVisible()
        self.shell = shell
        self.window = window
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        shell?.wentAway()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        shell?.cameBack()
    }
}
