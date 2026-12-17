#!/usr/bin/env node
// Writes the same fixture into both apps so every screen compares like with like. Called by `rwa` with RWA_SERIAL,
// RWA_ORIGINAL_PKG and RWA_NATIVE_PKG (and ADB). Needs debuggable builds: files go in through `adb shell run-as <pkg>`.
// Both apps read the same files, because the port keeps the original's storage format:
//   files/todoitems.json                                 the to-do list (StoreRetrieveData)
//   shared_prefs/com.avjindersekhon.themepref.xml         the app's theme (light or dark, its own setting)
//   shared_prefs/<package>_preferences.xml                the Settings screen's "Night mode" checkbox
// The app has its own Night mode setting and ignores the system one, so the seed follows the device: `rwa prove` sets
// the system to light or dark first (the config's `appearance`), and the seed turns the app's setting on or off to match.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const adb = process.env.ADB || path.join(process.env.ANDROID_HOME || path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');
const serial = process.env.RWA_SERIAL;
const A = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });

const dark = process.env.MINIMAL_TODO_THEME ? process.env.MINIMAL_TODO_THEME === 'dark' : /yes/i.test(A('shell', 'cmd uimode night'));

// Fixed ids, colours (ColorGenerator.MATERIAL values, as signed ints) and far-future reminder dates: the app clears a
// reminder whose date has passed, so the dates must stay in the future for as long as this fixture is used.
const argb = (hex) => (Number.parseInt(hex, 16) | 0);
const at = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h, mi); // both apps format it in the device time zone
export const items = [
  { todotext: 'Buy groceries for the week', tododescription: 'Milk, eggs, spinach, lemons and a sourdough loaf', todoreminder: true, tododate: at(2030, 3, 14, 18, 30), todocolor: argb('ff7986cb'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e01' },
  { todotext: 'Call the dentist about moving the appointment to next week', tododescription: '', todoreminder: false, todocolor: argb('ff4db6ac'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e02' },
  { todotext: 'Water the plants', tododescription: 'Balcony first, then the ferns in the hall', todoreminder: true, tododate: at(2030, 3, 15, 8, 0), todocolor: argb('ff81c784'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e03' },
  { todotext: 'Finish the quarterly report draft', tododescription: 'Charts from the sales sheet, two pages at most', todoreminder: false, todocolor: argb('ffff8a65'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e04' },
  { todotext: 'Pick up the dry cleaning', tododescription: '', todoreminder: false, todocolor: argb('ffba68c8'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e05' },
  { todotext: 'Book flights for the summer trip', tododescription: 'Window seats, morning flight', todoreminder: true, tododate: at(2030, 6, 1, 9, 15), todocolor: argb('ff4fc3f7'), todoidentifier: '6f1c2a3e-0b7d-4a51-9f3e-1a2b3c4d5e06' },
];

const xml = (body) => `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n${body}\n</map>\n`;
const theme = xml(`    <string name="com.avjindersekhon.savedtheme">com.avjindersekon.${dark ? 'dark' : 'light'}theme</string>`);
const night = xml(`    <boolean name="NightModePreference" value="${dark}" />`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seed-'));
const stage = '/data/local/tmp/rwa-seed';
function put(pkg, local, rel) {
  const name = path.basename(rel);
  A('push', local, `${stage}-${name}`);
  A('shell', `chmod 644 ${stage}-${name}; run-as ${pkg} sh -c 'mkdir -p ${path.dirname(rel)} && cp ${stage}-${name} ${rel}'; rm -f ${stage}-${name}`);
}

try {
  fs.writeFileSync(path.join(tmp, 'todoitems.json'), JSON.stringify(items));
  fs.writeFileSync(path.join(tmp, 'com.avjindersekhon.themepref.xml'), theme);
  for (const pkg of [process.env.RWA_ORIGINAL_PKG, process.env.RWA_NATIVE_PKG]) {
    if (!pkg) continue;
    if (!A('shell', `pm list packages ${pkg}`).split('\n').some((l) => l.trim() === `package:${pkg}`)) continue;
    fs.writeFileSync(path.join(tmp, `${pkg}_preferences.xml`), night);
    put(pkg, path.join(tmp, 'todoitems.json'), 'files/todoitems.json');
    put(pkg, path.join(tmp, 'com.avjindersekhon.themepref.xml'), 'shared_prefs/com.avjindersekhon.themepref.xml');
    put(pkg, path.join(tmp, `${pkg}_preferences.xml`), `shared_prefs/${pkg}_preferences.xml`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`seeded ${items.length} to-dos (${dark ? 'dark' : 'light'})`);
