import Flutter
import UIKit

// Replaces the generated ios/Runner/AppDelegate.swift: registers the RwaChannels platform channel and the UISwitch platform view (RwaChannels.swift).
@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let messenger = engineBridge.applicationRegistrar.messenger()
    RwaChannels.register(messenger: messenger)
    engineBridge.pluginRegistry.registrar(forPlugin: "RwaSwitch")?
      .register(RwaSwitchFactory(messenger: messenger), withId: "rwa/switch")
  }
}
