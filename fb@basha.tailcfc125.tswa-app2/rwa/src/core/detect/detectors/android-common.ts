import { depFacts, ev, filesMatching } from '../lib.js';
import type { DetectorMatch } from '../types.js';
import type { DirView } from '../view.js';

/** The Android application module of a Gradle project: its folder and build file text. Internal. */
export function androidApp(v: DirView): { dir: string; file: string; text: string } | undefined {
  return v.gradle().modules.find((m) => /com\.android\.application|android\.application/.test(m.text));
}

export const usesCompose = (text: string): boolean =>
  /compose\s*(=\s*)?true|androidx\.compose|org\.jetbrains\.kotlin\.plugin\.compose|kotlin\("plugin\.compose"\)|compose\.compiler/.test(
    text,
  );

export function androidMatch(v: DirView, compose: boolean): DetectorMatch | undefined {
  const app = androidApp(v);
  if (!app) return undefined;
  const all = v
    .gradle()
    .modules.map((m) => m.text)
    .join('\n');
  if (usesCompose(all) !== compose) return undefined;
  const pre = app.dir === '.' ? '' : `${app.dir}/`;
  const kotlin =
    /kotlin|\.kts$/.test(all) ||
    v.isDir(`${pre}src/main/kotlin`) ||
    v.find(['.kt'], { under: app.dir, limit: 1 }).length > 0;
  const manifest = v.exists(`${pre}src/main/AndroidManifest.xml`)
    ? `${pre}src/main/AndroidManifest.xml`
    : undefined;
  const sdk = /compileSdk(?:Version)?\s*[=(]?\s*(\d+)/.exec(all)?.[1];
  const libs = [...all.matchAll(/["']([\w.-]+:[\w.-]+)(?::[^"']*)?["']/g)].map((m) => m[1].split(':')[1]);
  const facts = depFacts(libs, app.file);
  const engines = new Set(facts.database?.engines ?? []);
  if (/androidx\.room|room-runtime/.test(all)) engines.add('sqlite');
  const routes = compose
    ? filesMatching(v, ['.kt'], /NavHost\(|composable\(\s*["'(]/, 8, app.dir)
    : manifest
      ? [manifest]
      : [];
  const w = v.exists('gradlew') ? './gradlew' : 'gradle';
  const mod = app.dir === '.' ? '' : `:${app.dir.replace(/\//g, ':')}:`;
  return {
    language: kotlin ? 'Kotlin' : 'Java',
    version: sdk ? `compileSdk ${sdk}` : undefined,
    kind: 'mobile-app',
    platforms: ['android'],
    entrypoints: manifest ? [manifest] : [],
    routes: { source: routes.length ? 'files' : 'none', files: routes },
    commands: {
      build: `${w} ${mod}assembleDebug`,
      run: `${w} ${mod}installDebug`,
      test: `${w} ${mod}testDebugUnitTest`,
    },
    ports: [],
    database: engines.size
      ? { engines: [...engines], ...(/room/.test(all) ? { orm: 'Room' } : {}) }
      : undefined,
    auth: [...facts.auth, ...(/firebase-auth/.test(all) ? ['firebase'] : [])],
    packageManager: 'gradle',
    features: /hilt|dagger/.test(all) ? ['hilt'] : [],
    confidence: manifest ? 0.96 : 0.88,
    evidence: [
      ev(app.file, 'com.android.application plugin'),
      ev(app.file, compose ? 'Jetpack Compose enabled' : 'no Compose: Android Views'),
      ...(manifest ? [ev(manifest, 'Android manifest')] : []),
    ],
    owns: v
      .gradle()
      .modules.map((m) => m.dir)
      .filter((d) => d !== '.'),
  };
}
