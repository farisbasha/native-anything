#!/usr/bin/env node
// Writes the same state into both apps so every screen compares like with like. Called by `rwa` with RWA_SERIAL,
// RWA_ORIGINAL_PKG and RWA_NATIVE_PKG (and ADB). Needs debuggable builds: data goes in through `adb shell run-as <pkg>`.
// State: logged in as a fictional user (the account screen needs it), the tutorial not yet done, no appearance picked
// (so the app follows the system theme the driver sets). Everything else the app shows comes from its bundled data.json.
// - The original keeps it in Capacitor Preferences: on Android the SharedPreferences file shared_prefs/CapacitorStorage.xml
//   (@capacitor/preferences 8.0.1, PreferencesConfiguration.DEFAULTS.group), one <string> per key.
// - The port keeps the same keys in AsyncStorage: the SQLite file databases/RKStorage, table catalystLocalStorage.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const adb = process.env.ADB || path.join(process.env.ANDROID_HOME || path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');
const serial = process.env.RWA_SERIAL;
const A = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });

const prefs = { hasLoggedIn: 'true', username: 'Jordan Lee' };
const ORIGINAL = 'io.ionic.conference.angular';

const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const stage = '/data/local/tmp/rwa-seed';
function put(pkg, local, rel) {
  const name = path.basename(rel);
  A('push', local, `${stage}-${name}`);
  A('shell', `chmod 644 ${stage}-${name}; run-as ${pkg} sh -c 'mkdir -p ${path.dirname(rel)} && cp ${stage}-${name} ${rel}'; rm -f ${stage}-${name}`);
}
const installed = (pkg) => A('shell', `pm list packages ${pkg}`).split('\n').some((l) => l.trim() === `package:${pkg}`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seed-'));
try {
  const done = new Set();
  for (const pkg of [process.env.RWA_ORIGINAL_PKG, process.env.RWA_NATIVE_PKG]) {
    if (!pkg || done.has(pkg) || !installed(pkg)) continue;
    done.add(pkg);
    A('shell', `am force-stop ${pkg}`);
    if (pkg === ORIGINAL) {
      const f = path.join(tmp, 'CapacitorStorage.xml');
      const body = Object.entries(prefs).map(([k, v]) => `    <string name="${xml(k)}">${xml(v)}</string>`).join('\n');
      fs.writeFileSync(f, `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n${body}\n</map>\n`);
      put(pkg, f, 'shared_prefs/CapacitorStorage.xml');
    } else {
      const rk = path.join(tmp, 'RKStorage');
      fs.rmSync(rk, { force: true });
      execFileSync('sqlite3', [rk], {
        input: [
          'PRAGMA user_version = 1;',
          'CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
          ...Object.entries(prefs).map(([k, v]) => `INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES (${q(k)}, ${q(v)});`),
        ].join('\n'),
      });
      A('shell', `run-as ${pkg} sh -c 'rm -f databases/RKStorage-journal databases/RKStorage-wal databases/RKStorage-shm'`);
      put(pkg, rk, 'databases/RKStorage');
    }
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`seeded ${Object.keys(prefs).join(', ')}`);
