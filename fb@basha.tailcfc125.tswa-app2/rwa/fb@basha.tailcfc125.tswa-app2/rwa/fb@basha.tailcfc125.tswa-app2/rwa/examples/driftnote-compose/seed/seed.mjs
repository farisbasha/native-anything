#!/usr/bin/env node
// Writes the same fixture into both Android apps so every screen compares like with like.
// Called by `rwa` with NATIVEANY_SERIAL, NATIVEANY_ORIGINAL_PKG, NATIVEANY_NATIVE_PKG (and ADB).
// Needs debuggable builds: app data is written through `adb shell run-as <pkg>`.
// The fixture is the same as examples/driftnote-swiftui/seed/seed.mjs (keep both in sync).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const adb = process.env.ADB || path.join(process.env.ANDROID_HOME || path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');
const serial = process.env.NATIVEANY_SERIAL;
const A = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });

const THEME = process.env.DRIFTNOTE_THEME === 'dark' ? 'dark' : 'light';
const now = Date.now();
const ago = (days, hours = 12) => new Date(now - (days * 24 + hours) * 3600e3).toISOString();
const v = (id, title, body, days, hours) => ({ id, title, body, timestamp: ago(days, hours) });

const notes = [
  {
    id: 'n1', title: 'Weekend trip plan', is_pinned: 1, is_synced: 1, updated: ago(1),
    body: 'Leave Friday after work. Book the cabin near the lake, pack hiking boots and the camera. Sunday: slow breakfast, drive back before dark.',
    versions: [v('v_n1_3', 'Weekend trip plan', 'Leave Friday after work. Book the cabin near the lake, pack hiking boots and the camera. Sunday: slow breakfast, drive back before dark.', 1, 12),
      v('v_n1_2', 'Weekend trip', 'Leave Friday after work. Book the cabin near the lake and pack hiking boots.', 2, 12),
      v('v_n1_1', 'Trip', 'Cabin near the lake?', 4, 12)],
  },
  {
    id: 'n2', title: 'Grocery list', is_pinned: 0, is_synced: 0, updated: ago(2),
    body: '- oat milk\n- eggs\n- spinach\n- lemons\n- sourdough loaf\n- dark chocolate',
    versions: [v('v_n2_2', 'Grocery list', '- oat milk\n- eggs\n- spinach\n- lemons\n- sourdough loaf\n- dark chocolate', 2, 12),
      v('v_n2_1', 'Grocery list', '- oat milk\n- eggs', 3, 12)],
  },
  {
    id: 'n3', title: 'Q4 roadmap meeting notes', is_pinned: 0, is_synced: 1, updated: ago(3),
    body: 'Agenda: search relevance, offline mode polish, onboarding experiments. Decisions: ship version history in November, defer sharing to Q1. Action items: Priya drafts the sync spec, Sam reviews the conflict modal copy.',
    versions: [v('v_n3_1', 'Q4 roadmap meeting notes', 'Agenda: search relevance, offline mode polish, onboarding experiments.', 3, 12)],
  },
  {
    id: 'n4', title: 'Book recommendations', is_pinned: 0, is_synced: 0, updated: ago(5),
    body: 'The Overstory, Piranesi, A Psalm for the Wild-Built. Ask Maya about the new Ted Chiang collection.',
    versions: [],
  },
  { id: 'n5', title: '', is_pinned: 0, is_synced: 1, updated: ago(6), body: 'Quick idea about the onboarding flow: show the offline badge first.', versions: [] },
  {
    id: 'n6', title: 'Old packing list', is_pinned: 0, is_synced: 1, updated: ago(20),
    body: 'Passport, charger, headphones.', versions: [],
  },
  { id: 't1', title: 'Draft: newsletter intro', is_pinned: 0, is_synced: 1, is_deleted: 1, updated: '2026-12-02T09:30:00.000Z', body: 'Welcome back! This month we are talking about sleep.', versions: [] },
  { id: 't2', title: 'Wifi password ideas', is_pinned: 0, is_synced: 1, is_deleted: 1, updated: '2026-11-21T15:10:00.000Z', body: '', versions: [] },
].map((n) => ({ ...n, is_deleted: n.is_deleted ?? 0, created: n.updated }));

const settings = { themeMode: THEME, autoSyncEnabled: false, wifiOnlyEnabled: false, hapticsEnabled: true, recentSearches: ['roadmap', 'grocery'] };
const user = { name: 'Alex Rivera', email: 'alex@example.com' };
const auth = { isAuthenticated: true, user, isPinLocked: false, pinCode: null };


const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seed-'));
const stage = '/data/local/tmp/rwa-seed';
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

/** Copies a local file into an app's private dir (run-as needs a debuggable app). */
function put(pkg, local, rel) {
  const name = path.basename(rel);
  A('push', local, `${stage}-${name}`);
  A('shell', `chmod 644 ${stage}-${name}; run-as ${pkg} sh -c 'mkdir -p ${path.dirname(rel)} && cp ${stage}-${name} ${rel}'; rm -f ${stage}-${name}`);
}

try {
  const origPkg = process.env.NATIVEANY_ORIGINAL_PKG;
  if (origPkg) {
    // expo-sqlite: files/SQLite/driftnote.db
    const db = path.join(tmp, 'driftnote.db');
    const sql = [
      `CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL, is_synced INTEGER NOT NULL DEFAULT 0, is_deleted INTEGER NOT NULL DEFAULT 0, is_pinned INTEGER NOT NULL DEFAULT 0, version_history TEXT NOT NULL DEFAULT '[]');`,
      ...notes.map(
        (n) =>
          `INSERT INTO notes (id, title, body, created_at, updated_at, is_synced, is_deleted, is_pinned, version_history) VALUES (${q(n.id)}, ${q(n.title)}, ${q(n.body)}, ${q(n.created)}, ${q(n.updated)}, ${n.is_synced}, ${n.is_deleted}, ${n.is_pinned}, ${q(JSON.stringify(n.versions))});`,
      ),
    ].join('\n');
    execFileSync('sqlite3', [db], { input: sql });
    A('shell', `run-as ${origPkg} sh -c 'rm -f files/SQLite/driftnote.db-wal files/SQLite/driftnote.db-shm'`);
    put(origPkg, db, 'files/SQLite/driftnote.db');
    // AsyncStorage (Android): databases/RKStorage, table catalystLocalStorage(key, value)
    const rk = path.join(tmp, 'RKStorage');
    const kv = {
      '@driftnote_auth': JSON.stringify(auth),
      '@driftnote_settings': JSON.stringify(settings),
      '@driftnote_has_completed_onboarding': 'true',
    };
    execFileSync('sqlite3', [rk], {
      input: [
        'PRAGMA user_version = 1;', // ReactDatabaseSupplier deletes a database whose version is not 1
        'CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
        ...Object.entries(kv).map(([k, v]) => `INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES (${q(k)}, ${q(v)});`),
      ].join('\n'),
    });
    A('shell', `run-as ${origPkg} sh -c 'rm -f databases/RKStorage-journal databases/RKStorage-wal databases/RKStorage-shm'`);
    put(origPkg, rk, 'databases/RKStorage');
  }
  const nat = process.env.NATIVEANY_NATIVE_PKG;
  if (nat) {
    const rows = notes.map((n) => ({
      id: n.id, title: n.title, body: n.body, created_at: n.created, updated_at: n.updated,
      is_synced: !!n.is_synced, is_deleted: !!n.is_deleted, is_pinned: !!n.is_pinned, version_history: n.versions,
    }));
    fs.writeFileSync(path.join(tmp, 'notes.json'), JSON.stringify(rows));
    fs.writeFileSync(path.join(tmp, 'settings.json'), JSON.stringify(settings));
    fs.writeFileSync(path.join(tmp, 'auth.json'), JSON.stringify(user));
    for (const f of ['notes.json', 'settings.json', 'auth.json']) put(nat, path.join(tmp, f), `files/${f}`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`seeded ${notes.length} notes (${THEME})`);
