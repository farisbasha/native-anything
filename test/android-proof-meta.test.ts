import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(import.meta.dirname, '../..');
const script = path.join(repo, 'scripts/android-proof-meta.mjs');
const fixture = (n: string) => fs.readFileSync(path.join(repo, 'test/fixtures/android', n), 'utf8');

// The port's Gradle files as a Compose port declares them (inline: the test must not depend on an example being present).
const portApp = 'dependencies {\n    val bom = platform("androidx.compose:compose-bom:2024.12.01")\n}\n';
const portRoot = 'plugins {\n    id("org.jetbrains.kotlin.android") version "2.1.20" apply false\n}\n';

interface Entry {
  id: string;
  version: string;
}
type Stack = (o: object) => Entry[];

const env = {
  API_LEVEL: '34',
  EMU_TARGET: 'google_apis',
  EMU_ARCH: 'x86_64',
  EMU_PROFILE: 'pixel_2',
  FLUTTER_VERSION: '3.50.3',
};

describe('android proof ledger metadata: the stack that was really measured', async () => {
  const { ledgerStack, viewsOriginalStack } = (await import(pathToFileURL(script).href)) as {
    ledgerStack: Stack;
    viewsOriginalStack: (g: string) => Entry[];
  };
  const ids = (s: Entry[]) => s.map((e) => e.id);

  it('an Android Views original names its views library, language and targetSdk, never Expo', () => {
    const s = ledgerStack({
      pack: 'android-views-to-compose',
      dep: { expo: '58.0.0', 'react-native': '0.81.5' },
      originalGradle: fixture('minimal-todo-app.build.gradle'),
      portAppGradle: portApp,
      portRootGradle: portRoot,
      env,
    });
    assert.ok(!ids(s).includes('expo') && !ids(s).includes('react-native'), JSON.stringify(s));
    assert.deepEqual(s.slice(0, 5), [
      { id: 'android-support-library', version: '23.1.0' },
      { id: 'language', version: 'java' },
      { id: 'original-target-sdk', version: '23' },
      { id: 'compose-bom', version: '2024.12.01' },
      { id: 'kotlin', version: '2.1.20' },
    ]);
    assert.equal(s.find((e) => e.id === 'android')?.version, 'API 34 google_apis x86_64 (emulator, pixel_2)');
  });

  it('a Kotlin AndroidX original is told apart from a Java Support Library one', () => {
    const g = `apply plugin: 'kotlin-android'\nandroid { defaultConfig { targetSdkVersion 29 } }\ndependencies { implementation 'androidx.appcompat:appcompat:1.1.0' }`;
    assert.deepEqual(viewsOriginalStack(g), [
      { id: 'androidx-appcompat', version: '1.1.0' },
      { id: 'language', version: 'kotlin' },
      { id: 'original-target-sdk', version: '29' },
    ]);
  });

  it('a missing build file is recorded as unknown, not guessed', () => {
    assert.deepEqual(
      viewsOriginalStack('').map((e) => e.version),
      ['unknown', 'java', 'unknown'],
    );
  });

  it('Expo and Flutter packs keep their stacks', () => {
    const expo = ledgerStack({
      pack: 'expo-to-compose',
      dep: { expo: '58.0.0', 'react-native': '0.81.5' },
      env,
    });
    assert.deepEqual(expo.slice(0, 2), [
      { id: 'expo', version: '58.0.0' },
      { id: 'react-native', version: '0.81.5' },
    ]);
    assert.ok(ids(ledgerStack({ pack: 'flutter-to-expo', dep: {}, env })).includes('flutter'));
    assert.ok(!ids(expo).includes('flutter'));
  });

  it('a bare React Native original ported to Expo names the original React Native and the port Expo and React Native', () => {
    const s = ledgerStack({
      pack: 'react-native-to-expo',
      dep: { 'react-native': '0.63.4' },
      portDep: { expo: '~58.1.3', 'react-native': '0.88.2' },
      env: { ...env, EMU_PROFILE: 'pixel_6' },
    });
    assert.deepEqual(s.slice(0, 3), [
      { id: 'react-native', version: '0.63.4' },
      { id: 'expo', version: '~58.1.3' },
      { id: 'react-native-port', version: '0.88.2' },
    ]);
  });

  it('an Ionic original names its installed Ionic, Angular and Capacitor versions and the port its Expo', () => {
    const dep = { '@ionic/angular': '^9.0.0', '@angular/core': '^22.2.3', '@capacitor/android': '8.7.1' };
    const lock = {
      packages: {
        'node_modules/@ionic/angular': { version: '9.1.0' },
        'node_modules/@angular/core': { version: '22.3.3' },
        'node_modules/@capacitor/android': { version: '8.7.1' },
      },
    };
    const s = ledgerStack({
      pack: 'ionic-to-expo',
      dep,
      lock,
      portDep: { expo: '~58.1.3', 'react-native': '0.88.2' },
      env: { ...env, EMU_PROFILE: 'pixel_6' },
    });
    assert.deepEqual(s.slice(0, 5), [
      { id: 'ionic-angular', version: '9.1.0' },
      { id: 'angular', version: '22.3.3' },
      { id: 'capacitor', version: '8.7.1' },
      { id: 'expo', version: '~58.1.3' },
      { id: 'react-native-port', version: '0.88.2' },
    ]);
    assert.ok(!ids(s).includes('react-native'), JSON.stringify(s));
    // without the lockfile the ranges are written, and say that they are only declared
    const d = ledgerStack({ pack: 'ionic-to-expo', dep, portDep: {}, env });
    assert.equal(d[0].version, '^9.0.0 (declared)');
  });

  it('the CLI writes the proof-meta.json the publish workflow reads', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-meta-'));
    const g = path.join(dir, 'b.gradle');
    fs.writeFileSync(g, fixture('minimal-todo-app.build.gradle'));
    fs.mkdirSync(path.join(dir, 'app'));
    fs.writeFileSync(path.join(dir, 'app/build.gradle.kts'), portApp);
    fs.writeFileSync(path.join(dir, 'build.gradle.kts'), portRoot);
    const out = path.join(dir, 'proof-meta.json');
    const r = spawnSync(process.execPath, [script, out], {
      cwd: repo,
      env: {
        ...process.env,
        ...env,
        LEDGER_PACK: 'android-views-to-compose',
        LEDGER_PORT_DIR: dir,
        KIND: 'prove',
        GITHUB_SHA: 'abc',
        PR: '12',
        ORIGINAL_GRADLE: g,
        PKG_JSON: path.join(dir, 'none.json'),
      },
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(m.pack, 'android-views-to-compose');
    assert.equal(m.pr, 12);
    assert.equal(m.mode, 'app');
    assert.ok(!m.stack.some((e: Entry) => e.id === 'expo'));
    assert.equal(m.stack.find((e: Entry) => e.id === 'compose-bom')?.version, '2024.12.01');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
