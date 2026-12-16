/**
 * Curated map from npm packages to their SwiftUI / iOS counterparts.
 * `effort` is what porting that dependency costs when a screen uses it:
 *   drop   nothing to port (build tooling, dev-only, RN shims, web support)
 *   easy   one SwiftUI view or one system API call
 *   medium a few views or a small layer of Swift code
 *   hard   a real chunk of work (custom drawing, native SDK, no 1:1 API)
 */
export type Effort = 'drop' | 'easy' | 'medium' | 'hard';

export interface ModuleInfo {
  swiftui: string;
  effort: Effort;
  note: string;
}

interface Entry extends ModuleInfo {
  /** Exact package names; a trailing `*` makes it a prefix match (e.g. `@react-native-firebase/*`). */
  match: string[];
}

const e = (match: string | string[], effort: Effort, swiftui: string, note: string): Entry => ({
  match: Array.isArray(match) ? match : [match],
  effort,
  swiftui,
  note,
});

export const MODULE_TABLE: Entry[] = [
  // Navigation
  e(
    'expo-router',
    'medium',
    'NavigationStack + TabView',
    'File routes become a NavigationStack path enum; keep the deep-link URL scheme.',
  ),
  e(
    '@react-navigation/native-stack',
    'easy',
    'NavigationStack',
    'Native stack already is UINavigationController; use navigationDestination.',
  ),
  e(
    '@react-navigation/stack',
    'medium',
    'NavigationStack',
    'JS stack; custom transitions need matchedGeometryEffect or custom transitions.',
  ),
  e('@react-navigation/bottom-tabs', 'easy', 'TabView', 'TabView with Tab items; badge via .badge().'),
  e(
    '@react-navigation/drawer',
    'medium',
    'NavigationSplitView or custom drawer',
    'No system drawer on iPhone; build a side-menu overlay.',
  ),
  e(
    '@react-navigation/*',
    'medium',
    'NavigationStack / TabView',
    'Navigation helpers; map each navigator to its SwiftUI container.',
  ),
  e(
    'react-native-screens',
    'drop',
    '(built in)',
    'Native screen containers; SwiftUI navigation already uses them.',
  ),
  e(
    'react-native-safe-area-context',
    'drop',
    'safe area (automatic)',
    'SwiftUI respects safe areas by default; use .ignoresSafeArea() sparingly.',
  ),
  e('react-native-pager-view', 'easy', 'TabView(.page)', 'Paged swipe views.'),
  // Animation and gestures
  e(
    'react-native-reanimated',
    'medium',
    'withAnimation / .animation / PhaseAnimator',
    'Shared values become @State; layout animations map to transitions; worklets disappear.',
  ),
  e('react-native-worklets', 'drop', '(not needed)', 'Worklet runtime; plain Swift closures replace it.'),
  e(
    'react-native-gesture-handler',
    'medium',
    'DragGesture / TapGesture / swipeActions',
    'Pan/tap handlers map to SwiftUI gestures; Swipeable maps to .swipeActions.',
  ),
  e(
    'lottie-react-native',
    'easy',
    'lottie-ios (LottieView)',
    'Add the Lottie SPM package and reuse the same JSON files.',
  ),
  e(
    '@gorhom/bottom-sheet',
    'easy',
    '.sheet with presentationDetents',
    'Snap points become presentationDetents.',
  ),
  e(
    'react-native-keyboard-controller',
    'drop',
    '(automatic keyboard avoidance)',
    'SwiftUI handles keyboard avoidance; use .scrollDismissesKeyboard.',
  ),
  e('@react-native-masked-view/masked-view', 'easy', '.mask { }', 'View.mask modifier.'),
  // Storage and files
  e(
    ['expo-sqlite', 'expo-sqlite/*'],
    'medium',
    'SwiftData or SQLite.swift / GRDB',
    'Includes expo-sqlite/kv-store (UserDefaults). Keep the same schema if sharing the DB file.',
  ),
  e(
    '@react-native-async-storage/async-storage',
    'easy',
    'UserDefaults / @AppStorage',
    'Key-value strings; JSON-encode values.',
  ),
  e(
    'react-native-mmkv',
    'medium',
    'UserDefaults / @AppStorage',
    'MMKV data does not carry over: export the old store from the RN build, then write the same keys and types into UserDefaults; use SwiftData if it holds more than preferences.',
  ),
  e('expo-secure-store', 'easy', 'Keychain Services', 'SecItemAdd / SecItemCopyMatching wrapper.'),
  e('expo-file-system', 'easy', 'FileManager', 'Documents and caches directories.'),
  e('expo-document-picker', 'easy', '.fileImporter', 'SwiftUI file importer.'),
  e(
    'expo-media-library',
    'medium',
    'Photos framework (PHPhotoLibrary)',
    'Needs the photo-library permission.',
  ),
  // Device and system
  e(
    'expo-notifications',
    'medium',
    'UserNotifications (UNUserNotificationCenter)',
    'Local schedules are easy; push needs APNs setup. Permission prompt appears on first run.',
  ),
  e('expo-haptics', 'easy', '.sensoryFeedback / UIImpactFeedbackGenerator', 'One modifier per haptic.'),
  e(
    'expo-image',
    'easy',
    'AsyncImage / Image',
    'Remote images via AsyncImage; use a cache package for heavy use.',
  ),
  e(
    'expo-image-picker',
    'easy',
    'PhotosPicker',
    'PhotosUI picker; camera capture needs UIImagePickerController.',
  ),
  e('expo-camera', 'hard', 'AVFoundation (AVCaptureSession)', 'Camera preview needs a UIViewRepresentable.'),
  e(
    'react-native-vision-camera',
    'hard',
    'AVFoundation (AVCaptureSession)',
    'Frame processors have no direct equivalent.',
  ),
  e(
    'expo-location',
    'medium',
    'CoreLocation (CLLocationManager)',
    'Permission flow plus delegate or async stream.',
  ),
  e(
    ['react-native-maps', 'expo-maps'],
    'medium',
    'MapKit (Map)',
    'Markers become Annotation, polylines MapPolyline and circles MapCircle; the camera region becomes MapCameraPosition, and clustering is MapKit annotation clustering rather than a JS layer.',
  ),
  e(
    'expo-av',
    'medium',
    'AVKit (VideoPlayer) / AVAudioPlayer',
    'Split into video and audio use; deprecated in Expo.',
  ),
  e('expo-video', 'easy', 'AVKit VideoPlayer', 'VideoPlayer(player:).'),
  e(
    'expo-audio',
    'medium',
    'AVAudioPlayer / AVAudioRecorder',
    'Playback and recording APIs; set the audio session.',
  ),
  e(
    'expo-linking',
    'easy',
    'onOpenURL / openURL',
    'Handle the URL scheme with .onOpenURL; open links with @Environment(\\.openURL).',
  ),
  e('expo-constants', 'easy', 'Bundle.main.infoDictionary', 'App version and build number from the bundle.'),
  e(
    'expo-splash-screen',
    'drop',
    'Launch Screen storyboard / UILaunchScreen',
    'Configure the launch screen in Info.plist; no runtime hide call.',
  ),
  e(
    'expo-status-bar',
    'easy',
    '.preferredColorScheme / .toolbarColorScheme',
    'Status bar style follows the color scheme.',
  ),
  e(
    'expo-system-ui',
    'easy',
    'window background color',
    'Set the root background; usually a Color in the root view.',
  ),
  e(
    'expo-updates',
    'drop',
    'none (no equivalent)',
    'OTA JS updates do not exist for native Swift; ship through the App Store.',
  ),
  e(
    'expo-dev-client',
    'drop',
    '(not needed)',
    'Debug tooling only; build the original in Release for parity captures.',
  ),
  e('expo-device', 'easy', 'UIDevice', 'Model and OS version.'),
  e('expo-localization', 'easy', 'Locale.current', 'Locale and calendar settings.'),
  e('expo-keep-awake', 'easy', 'UIApplication.isIdleTimerDisabled', 'Toggle while the screen is visible.'),
  e('expo-clipboard', 'easy', 'UIPasteboard / PasteButton', 'General pasteboard.'),
  e('expo-sharing', 'easy', 'ShareLink', 'ShareLink(item:).'),
  e('expo-contacts', 'medium', 'Contacts framework / ContactAccessButton', 'Permission plus CNContactStore.'),
  e('expo-calendar', 'medium', 'EventKit', 'Permission plus EKEventStore.'),
  e('expo-sensors', 'medium', 'CoreMotion (CMMotionManager)', 'Accelerometer, gyroscope, pedometer.'),
  e(
    'expo-tracking-transparency',
    'easy',
    'AppTrackingTransparency',
    'ATTrackingManager.requestTrackingAuthorization.',
  ),
  e('expo-store-review', 'easy', 'StoreKit requestReview', '@Environment(\\.requestReview).'),
  // Look
  e(
    'expo-glass-effect',
    'easy',
    '.glassEffect()',
    'iOS 26 Liquid Glass; GlassEffectContainer for grouped glass. Needs the iOS 26 SDK.',
  ),
  e(
    'expo-blur',
    'easy',
    '.background(.ultraThinMaterial)',
    'Materials replace BlurView; pick the closest thickness.',
  ),
  e('expo-linear-gradient', 'easy', 'LinearGradient', 'Same stops and start/end points.'),
  e(
    'expo-font',
    'easy',
    'bundled fonts + UIAppFonts',
    'Copy the font files into the native target and list them in Info.plist.',
  ),
  e(
    '@expo/vector-icons',
    'medium',
    'SF Symbols or bundled icon font',
    'Map each glyph to an SF Symbol, or bundle the icon font and use its code points.',
  ),
  e('expo-symbols', 'easy', 'Image(systemName:)', 'Already SF Symbols.'),
  e(
    'react-native-svg',
    'medium',
    'Path / Shape / Canvas',
    'Paths convert to SwiftUI Path; gradients and clip paths need care.',
  ),
  e(
    '@shopify/react-native-skia',
    'hard',
    'Canvas / Metal shaders',
    'Custom drawing and shaders have no 1:1 API; rebuild with Canvas.',
  ),
  e(
    'victory-native',
    'medium',
    'Swift Charts',
    'Chart marks (BarMark, LineMark) replace Victory components.',
  ),
  e(
    'react-native-gifted-charts',
    'medium',
    'Swift Charts',
    'Chart marks replace the chart components; match colors by hand.',
  ),
  e(
    'nativewind',
    'drop',
    '(styles become modifiers)',
    'Tailwind classes translate to SwiftUI modifiers; read the computed styles.',
  ),
  e('@shopify/flash-list', 'easy', 'List / LazyVStack', 'Native lists already recycle cells.'),
  e(
    '@react-native-community/datetimepicker',
    'easy',
    'DatePicker',
    'Match the picker style (compact, wheel, graphical).',
  ),
  e('@react-native-community/slider', 'easy', 'Slider', 'Slider(value:in:).'),
  e('@react-native-picker/picker', 'easy', 'Picker', 'Picker with a selection binding.'),
  // Web, auth, billing
  e(
    'react-native-webview',
    'medium',
    'WKWebView (UIViewRepresentable) / WebView on iOS 26',
    'Message bridge needs a WKScriptMessageHandler.',
  ),
  e('expo-web-browser', 'easy', 'SFSafariViewController / ASWebAuthenticationSession', 'In-app browser.'),
  e('expo-auth-session', 'medium', 'ASWebAuthenticationSession', 'OAuth flow with a callback URL scheme.'),
  e('expo-apple-authentication', 'easy', 'SignInWithAppleButton', 'AuthenticationServices.'),
  e(
    'expo-local-authentication',
    'easy',
    'LocalAuthentication (LAContext)',
    'Face ID / Touch ID; needs NSFaceIDUsageDescription.',
  ),
  e('react-native-purchases', 'medium', 'RevenueCat purchases-ios (SPM)', 'Same SDK, native API.'),
  e('react-native-iap', 'medium', 'StoreKit 2', 'Product.products(for:) and purchase().'),
  e(
    '@react-native-firebase/*',
    'medium',
    'Firebase iOS SDK (SPM)',
    'Same services; add GoogleService-Info.plist.',
  ),
  // State, data and utilities (pure JS: port the logic or use the Swift analogue)
  e(
    ['i18next', 'react-i18next'],
    'medium',
    'String Catalog (Localizable.xcstrings)',
    'Move translations into a String Catalog; plurals use variations.',
  ),
  e(
    '@tanstack/react-query',
    'medium',
    'async/await + @Observable cache',
    'Write a small fetch layer; keep the same endpoints and caching rules.',
  ),
  e('zustand', 'easy', '@Observable store', 'One @Observable class per store.'),
  e(
    ['redux', '@reduxjs/toolkit', 'react-redux'],
    'medium',
    '@Observable store + enum actions',
    'Reducers become methods on an @Observable model.',
  ),
  e('jotai', 'easy', '@Observable / @State', 'Atoms become properties.'),
  e('axios', 'easy', 'URLSession', 'async URLSession.data(for:) plus Codable.'),
  e(
    'react-hook-form',
    'easy',
    '@State + validation',
    'Form fields bind to @State; run validation on submit.',
  ),
  e('zod', 'easy', 'Codable + validation', 'Decode with Codable and validate by hand.'),
  e(['date-fns', 'dayjs'], 'easy', 'Date + Calendar + DateFormatter', 'Use Calendar and Date.FormatStyle.'),
  e(
    'expo-widgets',
    'hard',
    'WidgetKit (separate extension target)',
    'Widgets live in their own target with a timeline provider; share data with the app through an App Group container, not app state.',
  ),
  e(
    'expo-network',
    'easy',
    'NWPathMonitor (Network framework)',
    'Path updates replace the connectivity listener; check path.status and interface type.',
  ),
  e(
    'expo-speech',
    'easy',
    'AVSpeechSynthesizer',
    'Utterance rate, pitch and voice map directly; delegate callbacks report start and finish.',
  ),
  e(
    'react-native-track-player',
    'hard',
    'AVPlayer + MPNowPlayingInfoCenter + MPRemoteCommandCenter',
    'Background audio needs the audio session category, lock-screen metadata and remote commands wired by hand.',
  ),
  e(
    '@notifee/react-native',
    'medium',
    'UNUserNotificationCenter',
    'Channels become notification categories; triggers become calendar or time-interval requests.',
  ), // Platform shims
  e(['react-native-web', 'react-dom'], 'drop', '(not needed)', 'Web target only.'),
  e(['react', 'react-native', 'expo'], 'drop', 'SwiftUI', 'The framework being replaced.'),
];

/** Looks a package up in the table (exact name first, then prefix and subpath matches). */
export function lookupModule(pkg: string): ModuleInfo | undefined {
  let prefixHit: Entry | undefined;
  for (const entry of MODULE_TABLE) {
    for (const m of entry.match) {
      if (m === pkg) return entry;
      if (m.endsWith('*') && pkg.startsWith(m.slice(0, -1))) prefixHit ??= entry;
    }
  }
  return prefixHit;
}
