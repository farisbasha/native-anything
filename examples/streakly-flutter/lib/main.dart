import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'screens.dart';
import 'store.dart';
import 'theme.dart';
import 'ui.dart';

/// Same routes as the RN app (expo-router): `/`, `/new`, `/settings`, `/habit/<id>`, `/edit/<id>`.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  FlutterError.onError = (d) =>
      debugPrint('RWA_FLUTTER_ERROR ${d.exceptionAsString()}\n${d.stack}');
  // RN draws edge to edge under transparent system bars; do the same
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Color(0x00000000),
      systemNavigationBarColor: Color(0x00000000),
      systemNavigationBarContrastEnforced: false,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );
  // keep the accessibility tree on, so `uiautomator dump` (and screen readers) always see every widget
  SemanticsBinding.instance.ensureSemantics();
  final dir =
      await platform.invokeMethod<String>('filesDir') ??
      Directory.systemTemp.path;
  final store = await Store.open(dir);
  // iOS: the proof harness launches with `-RwaRoute /habit/h1` (UserDefaults); Android gets it from the activity intent
  final route = defaultTargetPlatform == TargetPlatform.iOS
      ? await platform.invokeMethod<String>('initialRoute')
      : null;
  final dpr =
      WidgetsBinding.instance.platformDispatcher.views.first.devicePixelRatio;
  await RNMetrics.preload(dpr, [for (final t in Ty.all) (t.size, t.weight)]);
  runApp(StreaklyApp(store: store, initialRoute: route));
}

class StreaklyApp extends StatelessWidget {
  const StreaklyApp({super.key, required this.store, this.initialRoute});
  final Store store;

  /// Tests: open this route instead of the platform's.
  final String? initialRoute;

  Route<void> _route(RouteSettings s, {required bool slide}) {
    final name = s.name ?? '/';
    final parts = name.split('/').where((e) => e.isNotEmpty).toList();
    Widget page;
    if (parts.isEmpty) {
      page = TodayScreen(store: store);
    } else if (parts[0] == 'settings') {
      page = SettingsScreen(store: store);
    } else if (parts[0] == 'new') {
      page = HabitEditorScreen(store: store);
    } else if (parts[0] == 'habit' && parts.length > 1) {
      page = HabitDetailScreen(store: store, id: parts[1]);
    } else if (parts[0] == 'edit' && parts.length > 1) {
      page = HabitEditorScreen(store: store, id: parts[1]);
    } else {
      page = TodayScreen(store: store);
    }
    return PageRouteBuilder<void>(
      settings: s,
      opaque: true,
      transitionDuration: slide
          ? const Duration(milliseconds: 280)
          : Duration.zero,
      reverseTransitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (_, _, _) => page,
      transitionsBuilder: (_, anim, _, child) => SlideTransition(
        position: Tween(
          begin: const Offset(1, 0),
          end: Offset.zero,
        ).chain(CurveTween(curve: ease)).animate(anim),
        child: child,
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([store, RNMetrics.version]),
    builder: (context, _) {
      final dark = switch (store.themePref) {
        'dark' => true,
        'light' => false,
        _ =>
          WidgetsBinding.instance.platformDispatcher.platformBrightness ==
              Brightness.dark,
      };
      return PaletteScope(
        palette: dark ? darkColors : lightColors,
        child: WidgetsApp(
          color: dark ? darkColors.background : lightColors.background,
          debugShowCheckedModeBanner: false,
          onGenerateInitialRoutes: (platformInitial) {
            final initial = initialRoute ?? platformInitial;
            return [
              _route(const RouteSettings(name: '/'), slide: false),
              if (initial != '/' && initial.isNotEmpty)
                _route(RouteSettings(name: initial), slide: false),
            ];
          },
          onGenerateRoute: (s) => _route(s, slide: true),
        ),
      );
    },
  );
}
