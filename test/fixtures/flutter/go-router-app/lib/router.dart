import 'package:go_router/go_router.dart';
import 'screens/home_screen.dart';
import 'screens/detail_screen.dart';
import 'screens/settings_page.dart';
import 'screens/scan_screen.dart';

// GoRoute( path: '/commented-out', builder: (c, s) => HomeScreen() ) is a comment and must not count
final router = GoRouter(
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const HomeScreen(),
      routes: [
        GoRoute(
          path: 'item/:id',
          name: 'detail',
          builder: (context, state) => DetailScreen(id: state.pathParameters['id']!),
        ),
        GoRoute(path: 'scan', pageBuilder: (c, s) => const NoTransitionPage(child: ScanScreen())),
      ],
    ),
    ShellRoute(
      builder: (context, state, child) => child,
      routes: [
        GoRoute(path: '/settings', builder: (c, s) => const SettingsPage()),
      ],
    ),
  ],
);
