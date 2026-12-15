#!/usr/bin/env node
// Writes the same fixture into both Android apps so every screen compares like with like.
// Called by `rwa` with NATIVEANY_SERIAL, NATIVEANY_ORIGINAL_PKG, NATIVEANY_NATIVE_PKG (and ADB).
// Needs debuggable builds: app data is written through `adb shell run-as <pkg>`.
// Dates are relative to today, so the charts and calendar always have history.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const adb = process.env.ADB || path.join(process.env.ANDROID_HOME || path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');
const serial = process.env.NATIVEANY_SERIAL;
const A = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });

const pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const daysAgo = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);

const habits = [
  {
    id: 'h1', name: 'Drink water', description: '8 glasses a day', icon: '💧', color: '#3E9BF7',
    frequency: { type: 'daily' }, reminder: { enabled: false, times: [{ hour: 9, minute: 0 }] },
    createdAt: key(daysAgo(52)), notificationIds: [],
    missed: (i) => i % 6 === 3 || i % 11 === 7, today: 'done',
  },
  {
    id: 'h2', name: 'Read 20 pages', description: '', icon: '📚', color: '#F5A623',
    frequency: { type: 'weekly', days: [1, 2, 3, 4, 5] }, reminder: { enabled: true, times: [{ hour: 21, minute: 0 }] },
    createdAt: key(daysAgo(30)), notificationIds: [],
    missed: (i) => i % 4 === 2, today: null,
  },
  {
    id: 'h3', name: 'Morning run', description: '5 km easy', icon: '🏃', color: '#30A46C',
    frequency: { type: 'weekly', days: [1, 3, 5] }, reminder: { enabled: false, times: [{ hour: 7, minute: 30 }] },
    createdAt: key(daysAgo(20)), notificationIds: [],
    missed: (i) => i % 5 === 1, today: null,
  },
];

const scheduled = (h, d) => h.frequency.type === 'daily' || h.frequency.days.includes(d.getDay());
const logs = {};
for (const h of habits) {
  const log = {};
  for (let i = 1; ; i++) {
    const d = daysAgo(i);
    if (key(d) < h.createdAt) break;
    if (scheduled(h, d)) log[key(d)] = h.missed(i) ? 'missed' : 'done';
  }
  if (h.today) log[key(today)] = h.today;
  logs[h.id] = log;
}
const json = JSON.stringify({ habits: habits.map(({ missed, today: _t, ...h }) => h), logs });
const settings = JSON.stringify({ theme: 'system', reminders: true });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seed-'));
const stage = '/data/local/tmp/rwa-seed';
const q = (s) => `'${s.replaceAll("'", "''")}'`;

/** Copies a local file into an app's private files dir (run-as needs a debuggable app). */
function put(pkg, local, rel) {
  const name = path.basename(rel);
  A('push', local, `${stage}-${name}`);
  A('shell', `chmod 644 ${stage}-${name}; run-as ${pkg} sh -c 'mkdir -p files/${path.dirname(rel)} && cp ${stage}-${name} files/${rel}'; rm -f ${stage}-${name}`);
}

try {
  const orig = process.env.NATIVEANY_ORIGINAL_PKG;
  if (orig) {
    // Streakly stores habits in expo-sqlite's kv-store: files/SQLite/ExpoSQLiteStorage, table storage(key, value)
    const db = path.join(tmp, 'ExpoSQLiteStorage');
    const sql = [
      'CREATE TABLE IF NOT EXISTS storage (key TEXT PRIMARY KEY NOT NULL, value TEXT);',
      `INSERT OR REPLACE INTO storage (key, value) VALUES ('habits-app/v1', ${q(json)});`,
      `INSERT OR REPLACE INTO storage (key, value) VALUES ('habits-app/settings/v1', ${q(settings)});`,
    ].join('\n');
    execFileSync('sqlite3', [db], { input: sql });
    A('shell', `run-as ${orig} sh -c 'rm -f files/SQLite/ExpoSQLiteStorage-wal files/SQLite/ExpoSQLiteStorage-shm'`);
    put(orig, db, 'SQLite/ExpoSQLiteStorage');
  }
  const nat = process.env.NATIVEANY_NATIVE_PKG;
  if (nat) {
    fs.writeFileSync(path.join(tmp, 'habits.json'), json);
    fs.writeFileSync(path.join(tmp, 'settings.json'), settings);
    put(nat, path.join(tmp, 'habits.json'), 'habits.json');
    put(nat, path.join(tmp, 'settings.json'), 'settings.json');
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`seeded ${habits.length} habits (today ${key(today)})`);
