import { depFacts, ev, filesMatching } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

export const flutter: Detector = {
  id: 'flutter',
  title: 'Flutter',
  language: 'Dart',
  frameworkId: 'flutter',
  kind: 'mobile-app',
  manifests: ['pubspec.yaml'],
  detect(v) {
    const spec = v.yaml('pubspec.yaml');
    const deps = (spec?.dependencies ?? {}) as Record<string, unknown>;
    const isFlutter = !!deps.flutter && /sdk:\s*flutter/.test(v.text('pubspec.yaml') ?? '');
    if (!spec || !isFlutter) return undefined;
    const env = (spec.environment ?? {}) as Record<string, unknown>;
    const names = [...Object.keys(deps), ...Object.keys((spec.dev_dependencies ?? {}) as object)].sort();
    const facts = depFacts(names, 'pubspec.yaml');
    const platforms = ['ios', 'android', 'web', 'macos', 'windows', 'linux'].filter((p) => v.isDir(p));
    const router = names.find((n) => ['go_router', 'auto_route', 'beamer'].includes(n));
    const routeFiles = filesMatching(v, ['.dart'], /GoRoute\(|routes:\s*[{<[]|onGenerateRoute/, 8, 'lib');
    const state = names.find((n) =>
      ['flutter_riverpod', 'riverpod', 'flutter_bloc', 'provider', 'get', 'mobx'].includes(n),
    );
    return {
      language: 'Dart',
      version: cleanVersion(
        typeof env.flutter === 'string' ? env.flutter : typeof env.sdk === 'string' ? env.sdk : undefined,
      ),
      kind: 'mobile-app',
      platforms: platforms.length ? platforms : ['ios', 'android'],
      entrypoints: v.exists('lib/main.dart') ? ['lib/main.dart'] : [],
      routes: { source: routeFiles.length ? 'files' : 'none', files: routeFiles },
      commands: {
        install: 'flutter pub get',
        build: 'flutter build apk --debug',
        run: 'flutter run',
        test: 'flutter test',
      },
      ports: [],
      database: facts.database,
      auth: facts.auth,
      packageManager: 'pub',
      features: [...(router ? [router] : []), ...(state ? [state] : [])],
      confidence: v.exists('lib/main.dart') ? 0.97 : 0.9,
      evidence: [
        ev('pubspec.yaml', 'dependency flutter (sdk)'),
        ...(v.exists('lib/main.dart') ? [ev('lib/main.dart', 'Flutter entry point')] : []),
        ...facts.evidence,
      ],
      owns: ['android', 'ios', 'macos', 'windows', 'linux', 'web'],
    };
  },
};
