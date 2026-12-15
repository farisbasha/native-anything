/**
 * Curated map from pub.dev packages to their React Native / Expo counterparts (the Flutter profile's module table).
 * `effort` is what porting that dependency costs when a screen uses it:
 *   drop   nothing to port (build tooling, dev-only, Flutter shims)
 *   easy   one component or one system call
 *   medium a few components or a small layer of code
 *   hard   a real chunk of work (custom drawing, native SDK, no 1:1 API)
 * `native: false` marks packages that are plain Dart (they port as code, not as a native module).
 */
export type Effort = 'drop' | 'easy' | 'medium' | 'hard';

export interface ModuleInfo {
  /** Counterpart on the Expo / React Native side. */
  expo: string;
  effort: Effort;
  native: boolean;
  note: string;
}

interface Entry extends ModuleInfo {
  /** Exact package names; a trailing `*` makes it a prefix match. */
  match: string[];
}

const e = (match: string | string[], effort: Effort, native: boolean, expo: string, note: string): Entry => ({
  match: Array.isArray(match) ? match : [match],
  effort,
  native,
  expo,
  note,
});

export const MODULE_TABLE: Entry[] = [
  // SDK and tooling
  e(
    ['flutter', 'flutter_localizations', 'flutter_test', 'integration_test', 'flutter_lints', 'lints'],
    'drop',
    false,
    '-',
    'SDK or lint package: nothing to port.',
  ),
  e('cupertino_icons', 'easy', false, '@expo/vector-icons', 'Icon font: pick the matching glyph set.'),
  e(
    [
      'build_runner',
      'json_serializable',
      'freezed',
      'freezed_annotation',
      'json_annotation',
      'injectable_generator',
    ],
    'drop',
    false,
    'TypeScript types / zod',
    'Code generation: replace with plain types or a schema library, do not port the generators.',
  ),
  // Navigation
  e(
    'go_router',
    'medium',
    false,
    'expo-router',
    'Route tree to file tree: a GoRoute path becomes a file, ShellRoute a _layout. Redirects become layout guards.',
  ),
  e(
    ['auto_route', 'beamer', 'routemaster', 'fluro'],
    'medium',
    false,
    'expo-router',
    'Same idea as go_router; generated route classes have no equivalent, routes are files.',
  ),
  // State
  e(
    [
      'provider',
      'riverpod',
      'flutter_riverpod',
      'hooks_riverpod',
      'get_it',
      'signals',
      'mobx',
      'flutter_mobx',
    ],
    'medium',
    false,
    'React context / Zustand',
    'ChangeNotifier or Notifier becomes a store (Zustand) or context + hooks. Port the state shape first, then the widgets.',
  ),
  e(
    ['bloc', 'flutter_bloc', 'hydrated_bloc', 'equatable'],
    'medium',
    false,
    'Redux Toolkit / Zustand',
    'Events and states map to actions and a reducer; Cubit maps to a Zustand store.',
  ),
  e(
    'get',
    'hard',
    true,
    'expo-router + Zustand',
    'GetX bundles routing, state, DI and i18n: split it before porting.',
  ),
  e(
    ['flutter_hooks'],
    'easy',
    false,
    'React hooks',
    'useState/useEffect map nearly 1:1 (HookWidget to function component).',
  ),
  // Data and networking
  e(
    ['http', 'dio', 'retrofit', 'chopper'],
    'easy',
    false,
    'fetch / axios',
    'Plain HTTP: port interceptors and error mapping.',
  ),
  e(
    ['graphql_flutter', 'graphql'],
    'medium',
    false,
    '@apollo/client',
    'Queries carry over unchanged; the client cache config does not.',
  ),
  e(
    ['shared_preferences', 'hive', 'hive_flutter', 'get_storage'],
    'easy',
    true,
    '@react-native-async-storage/async-storage / expo-sqlite/kv-store',
    'Key-value store: keep the same keys and JSON shape if existing user data must survive.',
  ),
  e(
    ['sqflite', 'drift', 'floor', 'isar', 'objectbox', 'sembast'],
    'hard',
    true,
    'expo-sqlite (+ drizzle-orm)',
    'Schema and migrations must be identical; Isar/ObjectBox have no RN twin: export and re-import.',
  ),
  e(
    ['path_provider', 'path'],
    'easy',
    true,
    'expo-file-system',
    'Directories differ per platform: check where the data lives.',
  ),
  e(
    [
      'firebase_core',
      'firebase_auth',
      'cloud_firestore',
      'firebase_storage',
      'firebase_messaging',
      'firebase_analytics',
      'firebase_crashlytics',
      'firebase_remote_config',
    ],
    'medium',
    true,
    '@react-native-firebase/*',
    'Same Firebase project and config files; API names are close. Needs a development build, not Expo Go.',
  ),
  e(
    ['supabase_flutter', 'supabase'],
    'easy',
    false,
    '@supabase/supabase-js',
    'Same backend; swap storage adapter for sessions.',
  ),
  e(
    ['connectivity_plus', 'internet_connection_checker'],
    'easy',
    true,
    '@react-native-community/netinfo',
    'Event stream becomes a hook.',
  ),
  // Device APIs
  e(
    ['camera', 'image_picker'],
    'medium',
    true,
    'expo-camera / expo-image-picker',
    'Permissions flow differs; test on a device.',
  ),
  e(
    ['geolocator', 'location'],
    'medium',
    true,
    'expo-location',
    'Background location needs extra config and a development build.',
  ),
  e(
    ['permission_handler'],
    'easy',
    true,
    'expo-* permission hooks',
    'Each Expo module asks for its own permission; there is no single handler.',
  ),
  e(
    ['url_launcher'],
    'easy',
    true,
    'expo-linking / expo-web-browser',
    'Deep link schemes need declaring in app.json.',
  ),
  e(
    ['flutter_local_notifications', 'awesome_notifications'],
    'hard',
    true,
    'expo-notifications',
    'Channels, scheduling and tap handling differ in detail. Check each notification type on a device.',
  ),
  e(
    ['local_auth'],
    'easy',
    true,
    'expo-local-authentication',
    'Biometric prompt: same flow, different error codes.',
  ),
  e(
    ['flutter_secure_storage'],
    'easy',
    true,
    'expo-secure-store',
    'Keystore/Keychain backed on both; stored values do not migrate.',
  ),
  e(
    ['share_plus'],
    'easy',
    true,
    'expo-sharing / Share (react-native)',
    'Files vs text: expo-sharing for files, Share for text.',
  ),
  e(
    ['package_info_plus', 'device_info_plus'],
    'easy',
    true,
    'expo-application / expo-device',
    'Read-only info.',
  ),
  e(['vibration', 'haptic_feedback'], 'easy', true, 'expo-haptics', 'Patterns differ: use presets.'),
  e(['wakelock_plus', 'wakelock'], 'easy', true, 'expo-keep-awake', 'One hook, no extra config.'),
  e(['sensors_plus'], 'easy', true, 'expo-sensors', 'Streams become subscriptions.'),
  e(['file_picker'], 'easy', true, 'expo-document-picker', 'Single or multiple pick.'),
  e(
    ['webview_flutter', 'flutter_inappwebview'],
    'medium',
    true,
    'react-native-webview',
    'JavaScript channels become onMessage; cookies need care.',
  ),
  // Media
  e(
    ['video_player', 'chewie', 'better_player'],
    'medium',
    true,
    'expo-video',
    'Controls are your own UI in both; fullscreen and PiP differ.',
  ),
  e(
    ['audioplayers', 'just_audio', 'audio_session'],
    'medium',
    true,
    'expo-audio',
    'Playlists and background audio need a development build.',
  ),
  e(
    ['cached_network_image', 'flutter_cache_manager'],
    'easy',
    true,
    'expo-image',
    'Disk cache is built in; placeholders map to blurhash/thumbhash.',
  ),
  e(
    ['flutter_svg'],
    'easy',
    true,
    'react-native-svg',
    'Static SVG assets: use react-native-svg-transformer.',
  ),
  e(['lottie'], 'easy', true, 'lottie-react-native', 'Same JSON files.'),
  e(
    ['rive'],
    'hard',
    true,
    'rive-react-native',
    'Different runtime and state-machine API: check each animation.',
  ),
  // UI toolkits and drawing
  e(
    ['google_fonts'],
    'easy',
    false,
    '@expo-google-fonts/* + expo-font',
    'Bundle the font files; runtime download is a different flow.',
  ),
  e(
    ['flutter_animate', 'animations', 'simple_animations'],
    'medium',
    false,
    'react-native-reanimated',
    'Implicit animations map to withTiming/withSpring; shared-axis transitions are manual.',
  ),
  e(
    ['fl_chart', 'syncfusion_flutter_charts', 'charts_flutter', 'graphic'],
    'hard',
    false,
    'react-native-svg + victory-native',
    'Charts are drawn, not composed: expect to redraw them and compare against screenshots.',
  ),
  e(
    ['flame', 'flame_audio', 'forge2d'],
    'hard',
    true,
    'no counterpart (react-native-skia or a game engine)',
    'A Flutter game engine: not a screen-by-screen port. Out of scope for this pack.',
  ),
  e(
    ['flutter_map', 'google_maps_flutter', 'mapbox_maps_flutter'],
    'hard',
    true,
    'react-native-maps / @rnmapbox/maps',
    'Camera, markers and clustering differ; tile styling does not carry over.',
  ),
  e(
    ['flutter_slidable'],
    'medium',
    false,
    'react-native-gesture-handler (Swipeable)',
    'Swipe actions are gesture code.',
  ),
  e(
    ['reorderables', 'drag_and_drop_lists'],
    'medium',
    false,
    'react-native-draggable-flatlist',
    'Drag handles and auto-scroll differ.',
  ),
  e(
    ['pull_to_refresh', 'infinite_scroll_pagination'],
    'easy',
    false,
    'FlatList refreshControl / onEndReached',
    'Built into FlatList.',
  ),
  e(
    ['intl', 'easy_localization', 'flutter_i18n'],
    'medium',
    false,
    'i18next / expo-localization',
    'ARB files to JSON; plural and gender rules need checking.',
  ),
  e(
    ['timeago', 'jiffy', 'timezone'],
    'easy',
    false,
    'date-fns / dayjs',
    'Format strings differ; compare outputs.',
  ),
  e(
    ['uuid', 'collection', 'rxdart', 'async', 'meta', 'logger', 'freezed'],
    'easy',
    false,
    'uuid / lodash / rxjs',
    'Plain Dart helpers.',
  ),
  e(
    ['flutter_launcher_icons', 'flutter_native_splash'],
    'drop',
    false,
    'app.json icon / splash',
    'Set icon and splash in app.json.',
  ),
  e(
    ['in_app_purchase', 'purchases_flutter'],
    'hard',
    true,
    'react-native-iap / react-native-purchases',
    'Store receipts and entitlements: test in sandbox.',
  ),
  e(
    ['google_mobile_ads'],
    'hard',
    true,
    'react-native-google-mobile-ads',
    'Ad units carry over; mediation adapters need re-adding.',
  ),
  e(
    ['workmanager', 'background_fetch', 'flutter_background_service'],
    'hard',
    true,
    'expo-background-task / expo-task-manager',
    'OS rules for background work differ: expect behaviour changes.',
  ),
];

const exact = new Map<string, Entry>();
const prefixes: [string, Entry][] = [];
for (const entry of MODULE_TABLE) {
  for (const m of entry.match) {
    if (m.endsWith('*')) prefixes.push([m.slice(0, -1), entry]);
    else exact.set(m, entry);
  }
}

/** The table entry for a pub.dev package, or undefined when it is not curated. */
export function lookupModule(pkg: string): ModuleInfo | undefined {
  const hit = exact.get(pkg) ?? prefixes.find(([p]) => pkg.startsWith(p))?.[1];
  return hit ? { expo: hit.expo, effort: hit.effort, native: hit.native, note: hit.note } : undefined;
}
