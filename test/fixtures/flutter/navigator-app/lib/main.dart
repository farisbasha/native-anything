import 'package:flutter/material.dart';
import 'login_page.dart';
import 'feed_page.dart';
import 'profile_view.dart';

class App extends StatelessWidget {
  const App({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        routes: {
          '/': (context) => const LoginPage(),
          '/feed': (ctx) => const FeedPage(),
        },
        onGenerateRoute: (settings) {
          switch (settings.name) {
            case '/profile/:id':
              return MaterialPageRoute(builder: (_) => const ProfileView());
            default:
              return null;
          }
        },
      );
}
