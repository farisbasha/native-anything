#!/usr/bin/env node
// Ledger metadata of a hosted Android proof (android-proof.yml): which pack, which commits and the stack that was measured. Data only;
// the publish workflow recomputes the verdict. The stack must name what the run really compared: an Expo original gets its Expo and
// React Native versions, an Android Views original its views library, language and SDK levels, never Expo.
//
//   android-proof-meta.mjs <out.json>     env: LEDGER_PACK LEDGER_APP KIND PR GITHUB_SHA PORT_TREE LEDGER_PORT_DIR FLUTTER_VERSION
//                                              API_LEVEL EMU_TARGET EMU_ARCH EMU_PROFILE ImageOS ImageVersion
//                                              PKG_JSON (the original's or port's package.json, may be '{}')
//                                              ORIGINAL_GRADLE (the original's app/build.gradle at the pinned commit, may be missing)
//                                              PKG_LOCK (the original's package-lock.json at the pinned commit, may be missing: then
//                                              the declared ranges of package.json are written, marked "declared")
import fs from 'node:fs';
import path from 'node:path';

/** Kinds of original a pack starts from: decides which stack entries describe it. */
const VIEWS_PACKS = new Set(['android-views-to-compose']);
const FLUTTER_PACKS = new Set(['expo-to-flutter', 'flutter-to-expo']);
/** A bare React Native original ported to Expo: the original's React Native and the port's Expo and React Native. */
const RN_TO_EXPO_PACKS = new Set(['react-native-to-expo']);
/** An Ionic (Angular, Capacitor) original ported to Expo: the original's Ionic, Angular and Capacitor, the port's Expo and React Native. */
const IONIC_PACKS = new Set(['ionic-to-expo']);

/** First capture group of `re` in `text`, or 'unknown'. */
const find = (text, re) => re.exec(text ?? '')?.[1] ?? 'unknown';

/** The stack of an Android Views original from its app/build.gradle (Groovy or Kotlin DSL). */
export function viewsOriginalStack(gradle) {
  const g = gradle ?? '';
  const support = find(g, /com\.android\.support:(?:appcompat-v7|design|recyclerview-v7):([\w.-]+)/);
  const androidx = find(g, /androidx\.appcompat:appcompat:([\w.-]+)/);
  const kotlin = /kotlin-android|org\.jetbrains\.kotlin\.android|kotlin\("android"\)/.test(g);
  return [
    support !== 'unknown'
      ? { id: 'android-support-library', version: support }
      : { id: 'androidx-appcompat', version: androidx },
    { id: 'language', version: kotlin ? 'kotlin' : 'java' },
    { id: 'original-target-sdk', version: find(g, /targetSdk(?:Version)?\s*=?\s*(\d+)/) },
  ];
}

/** The Compose port's own versions, from its Gradle files. */
export function composePortStack(appGradle, rootGradle) {
  return [
    { id: 'compose-bom', version: find(appGradle, /compose-bom:([\w.-]+)/) },
    { id: 'kotlin', version: find(rootGradle, /org\.jetbrains\.kotlin\.android"\)\s*version\s*"([\w.-]+)"/) },
  ];
}

/** The installed version of `name` from an npm lockfile (v2/v3 `packages`), else its declared range marked as such. */
export function resolvedVersion(name, dep = {}, lock) {
  const v = lock?.packages?.[`node_modules/${name}`]?.version;
  if (v) return v;
  return dep[name] ? `${dep[name]} (declared)` : 'unknown';
}

export function ledgerStack({ pack, dep = {}, portDep = {}, lock, originalGradle, portAppGradle, portRootGradle, env = {} }) {
  const head = VIEWS_PACKS.has(pack)
    ? [...viewsOriginalStack(originalGradle), ...composePortStack(portAppGradle, portRootGradle)]
    : IONIC_PACKS.has(pack)
      ? [
          { id: 'ionic-angular', version: resolvedVersion('@ionic/angular', dep, lock) },
          { id: 'angular', version: resolvedVersion('@angular/core', dep, lock) },
          { id: 'capacitor', version: resolvedVersion('@capacitor/android', dep, lock) },
          { id: 'expo', version: portDep.expo ?? 'unknown' },
          { id: 'react-native-port', version: portDep['react-native'] ?? 'unknown' },
        ]
      : RN_TO_EXPO_PACKS.has(pack)
      ? [
          { id: 'react-native', version: dep['react-native'] ?? 'unknown' },
          { id: 'expo', version: portDep.expo ?? 'unknown' },
          { id: 'react-native-port', version: portDep['react-native'] ?? 'unknown' },
        ]
      : [
        { id: 'expo', version: dep.expo ?? 'unknown' },
        { id: 'react-native', version: dep['react-native'] ?? 'unknown' },
        ...(FLUTTER_PACKS.has(pack) ? [{ id: 'flutter', version: env.FLUTTER_VERSION }] : []),
      ];
  return [
    ...head,
    { id: 'android', version: `API ${env.API_LEVEL} ${env.EMU_TARGET} ${env.EMU_ARCH} (emulator, ${env.EMU_PROFILE})` },
    { id: 'runner', version: `${env.ImageOS || 'ubuntu'} ${env.ImageVersion || ''}` },
  ];
}

function main() {
  const out = process.argv[2];
  const e = process.env;
  const read = (f) => (f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : undefined);
  const dep = JSON.parse(read(e.PKG_JSON) ?? '{}').dependencies ?? {};
  const lock = JSON.parse(read(e.PKG_LOCK) ?? '{}');
  const port = e.LEDGER_PORT_DIR ?? '';
  const portDep = JSON.parse(read(port && path.join(port, 'package.json')) ?? '{}').dependencies ?? {};
  const meta = {
    pack: e.LEDGER_PACK,
    app: e.LEDGER_APP || undefined,
    kind: e.KIND,
    mode: 'app',
    judgeSha: e.GITHUB_SHA,
    portSha: e.GITHUB_SHA,
    portTree: e.PORT_TREE || undefined,
    pr: /^[1-9][0-9]*$/.test(e.PR || '') ? Number(e.PR) : undefined,
    stack: ledgerStack({
      pack: e.LEDGER_PACK,
      dep,
      portDep,
      lock,
      originalGradle: read(e.ORIGINAL_GRADLE),
      portAppGradle: read(path.join(port, 'app/build.gradle.kts')),
      portRootGradle: read(path.join(port, 'build.gradle.kts')),
      env: e,
    }),
  };
  fs.writeFileSync(out, `${JSON.stringify(meta, null, 2)}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
