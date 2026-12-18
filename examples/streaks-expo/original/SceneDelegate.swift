import Flutter
import UIKit

// Proof hook, the iOS twin of MainActivity.getInitialRoute on Android: a launch URL (streaksorig://stats) becomes the engine's
// initial route, so the original's patched main.dart reads it from PlatformDispatcher.defaultRouteName before the first frame.
// The engine is created here with that route (no storyboard window, see build-original-ios.sh), and FlutterDeepLinkingEnabled is
// off, so Flutter does not also push the URL as a route. Without a URL the route is "/", the same as a plain launch.
class SceneDelegate: FlutterSceneDelegate {
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    if let windowScene = scene as? UIWindowScene {
      let route = connectionOptions.urlContexts.first?.url.absoluteString ?? "/"
      let engine = FlutterEngine(name: "streaks", project: nil)
      engine.run(withEntrypoint: nil, initialRoute: route)
      GeneratedPluginRegistrant.register(with: engine)
      let window = UIWindow(windowScene: windowScene)
      window.rootViewController = FlutterViewController(engine: engine, nibName: nil, bundle: nil)
      self.window = window
      window.makeKeyAndVisible()
    }
    super.scene(scene, willConnectTo: session, options: connectionOptions)
  }
}
