#!/usr/bin/env node
// Writes the same fixture into both apps so every screen compares like with like. Called by `rwa` with RWA_SERIAL,
// RWA_ORIGINAL_PKG and RWA_NATIVE_PKG (and ADB). Needs debuggable builds: data goes in through `adb shell run-as <pkg>`.
// The original keeps its state with redux-persist in AsyncStorage (key `persist:coronika`, whitelist dashboard, directory,
// settings, ventilationMode); on Android that is the SQLite file databases/RKStorage, table catalystLocalStorage. The port
// keeps the same storage (@react-native-async-storage/async-storage uses the same file and table), so one file serves both.
// Days are local midnights of the DEVICE clock and time zone, so the dashboard shows the seeded days as today and before.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const adb = process.env.ADB || path.join(process.env.ANDROID_HOME || path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');
const serial = process.env.RWA_SERIAL;
const A = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });

// device "now" and its UTC offset (+hhmm), so the midnights match moment() inside the apps
const [epoch, zone] = A('shell', 'date +%s\\ %z').trim().split(/\s+/);
const off = (zone.startsWith('-') ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3, 5))) * 60e3;
const localNow = Number(epoch) * 1000 + off;
const midnight = (daysAgo) => Math.floor(localNow / 864e5) * 864e5 - daysAgo * 864e5 - off;
const at = (daysAgo, h, m) => midnight(daysAgo) + (h * 60 + m) * 60e3;

// Fictional people and places (no contacts imported: no recordID).
const person = (id, fullName, lastUsed) => ({ id, fullName, lastUsed, emailAddresses: [], phoneNumbers: [], hidden: false });
const persons = [
  person('p1', 'Mia Hoffmann', at(0, 9, 30)),
  person('p2', 'Jonas Keller', at(1, 18, 0)),
  person('p3', 'Lena Brandt', at(2, 12, 15)),
  person('p4', 'Tom Fischer', 0),
  person('p5', 'Sara Lindqvist', 0),
];
const location = (id, title, description, lastUsed) => ({ id, title, description, phone: '', lastUsed });
const locations = [
  location('l1', 'Corner bakery', 'Elm Street 4', at(0, 8, 0)),
  location('l2', 'Office', '3rd floor, meeting room B', at(1, 10, 0)),
  location('l3', 'Climbing gym', '', 0),
];
const enc = (id, daysAgo, from, to, extra) => ({
  id, timestamp: midnight(daysAgo), timestampStart: at(daysAgo, ...from), timestampEnd: at(daysAgo, ...to),
  persons: [], location: undefined, note: '', mask: undefined, distance: undefined, outside: undefined, ventilation: undefined, ...extra,
});
const encounters = [
  enc('e1', 0, [8, 0], [8, 15], { location: 'l1', mask: true }),
  enc('e2', 0, [9, 30], [10, 30], { persons: ['p1'], distance: true, outside: true }),
  enc('e3', 1, [10, 0], [17, 0], { persons: ['p2'], location: 'l2', ventilation: true, note: 'Planning meeting' }),
  enc('e4', 2, [12, 15], [13, 0], { persons: ['p3', 'p2'], mask: false }),
];
const days = {};
for (let d = 0; d <= 21; d++) days[midnight(d)] = { encounters: [], timestamp: midnight(d) };
for (const e of encounters) days[e.timestamp].encounters.push(e);
days[midnight(3)].noEncounters = true;

const state = {
  dashboard: { days, firstStartHintConfirmed: true, firstStartHintVisible: false, lastUpdated: localNow - off, modalUpdateHintsVisible: false },
  directory: { persons, personsImporting: false, isHidePersonsModalVisible: false, isImportPersonsModalVisible: false, isMoreModalVisible: false, locations },
  // the show keys and data version of App/state.js: no welcome, no update or hint modals
  settings: {
    colorScheme: 'light', notificationChristmasEnabled: false, notificationDiaryEnabled: false, notificationDisinfectSmartphoneEnabled: false,
    notificationWashingHandsEnabled: false, notificationWashingHandsOption1Enabled: false, notificationWashingHandsOption2Enabled: false,
    showKeyEncounterHints: '1', showKeyUpdateHints: '1', showKeyVentilationModeHints: '1', showKeyWelcome: '8', versionDataStructure: '2',
  },
  ventilationMode: { duration: 1800, hours: 2, modalHintsVisible: false, timestamps: [] },
};
// redux-persist v6 writes each whitelisted slice as its own JSON string
const persisted = {};
for (const [k, v] of Object.entries(state)) persisted[k] = JSON.stringify(v);
persisted._persist = JSON.stringify({ version: -1, rehydrated: true });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seed-'));
const stage = '/data/local/tmp/rwa-seed';
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
function put(pkg, local, rel) {
  const name = path.basename(rel);
  A('push', local, `${stage}-${name}`);
  A('shell', `chmod 644 ${stage}-${name}; run-as ${pkg} sh -c 'mkdir -p ${path.dirname(rel)} && cp ${stage}-${name} ${rel}'; rm -f ${stage}-${name}`);
}

try {
  const rk = path.join(tmp, 'RKStorage');
  execFileSync('sqlite3', [rk], {
    input: [
      'PRAGMA user_version = 1;', // ReactDatabaseSupplier recreates a database whose version is not 1
      'CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
      `INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES ('persist:coronika', ${q(JSON.stringify(persisted))});`,
    ].join('\n'),
  });
  const done = new Set();
  for (const pkg of [process.env.RWA_ORIGINAL_PKG, process.env.RWA_NATIVE_PKG]) {
    if (!pkg || done.has(pkg)) continue;
    done.add(pkg);
    if (!A('shell', `pm list packages ${pkg}`).split('\n').some((l) => l.trim() === `package:${pkg}`)) continue;
    A('shell', `am force-stop ${pkg}`);
    A('shell', `run-as ${pkg} sh -c 'rm -f databases/RKStorage-journal databases/RKStorage-wal databases/RKStorage-shm'`);
    put(pkg, rk, 'databases/RKStorage');
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`seeded ${persons.length} persons, ${locations.length} locations, ${encounters.length} encounters (device zone ${zone})`);
