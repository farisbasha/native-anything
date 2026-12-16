#!/usr/bin/env node
// Writes the same fixture into both apps so every screen compares like with like.
// Called by `rwa` with NATIVEANY_ORIGINAL_DATA / NATIVEANY_NATIVE_DATA (app data containers).
// Dates are relative to now at seed time, half a day past a whole day, so "Nd ago" labels stay stable for 12 h.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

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

const orig = process.env.NATIVEANY_ORIGINAL_DATA;
if (orig) {
  const dir = path.join(orig, 'Documents', 'SQLite');
  fs.mkdirSync(dir, { recursive: true });
  const db = path.join(dir, 'driftnote.db');
  for (const f of [db, `${db}-wal`, `${db}-shm`]) fs.rmSync(f, { force: true });
  const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
  const sql = [
    'PRAGMA journal_mode = WAL;',
    `CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL, is_synced INTEGER NOT NULL DEFAULT 0, is_deleted INTEGER NOT NULL DEFAULT 0, is_pinned INTEGER NOT NULL DEFAULT 0, version_history TEXT NOT NULL DEFAULT '[]');`,
    ...notes.map(
      (n) =>
        `INSERT INTO notes (id, title, body, created_at, updated_at, is_synced, is_deleted, is_pinned, version_history) VALUES (${q(n.id)}, ${q(n.title)}, ${q(n.body)}, ${q(n.created)}, ${q(n.updated)}, ${n.is_synced}, ${n.is_deleted}, ${n.is_pinned}, ${q(JSON.stringify(n.versions))});`,
    ),
    'PRAGMA wal_checkpoint(TRUNCATE);',
  ].join('\n');
  execFileSync('sqlite3', [db], { input: sql });
  // AsyncStorage (iOS): Library/Application Support/<bundle id>/RCTAsyncLocalStorage_V1/manifest.json
  const bundle = process.env.NATIVEANY_ORIGINAL_BUNDLE_ID || 'dev.nativeanything.gate.driftnote';
  const asDir = path.join(orig, 'Library', 'Application Support', bundle, 'RCTAsyncLocalStorage_V1');
  fs.mkdirSync(asDir, { recursive: true });
  fs.writeFileSync(
    path.join(asDir, 'manifest.json'),
    JSON.stringify({
      '@driftnote_auth': JSON.stringify(auth),
      '@driftnote_settings': JSON.stringify(settings),
      '@driftnote_has_completed_onboarding': 'true',
    }),
  );
}
const nat = process.env.NATIVEANY_NATIVE_DATA;
if (nat) {
  fs.mkdirSync(path.join(nat, 'Documents'), { recursive: true });
  const rows = notes.map((n) => ({
    id: n.id, title: n.title, body: n.body, created_at: n.created, updated_at: n.updated,
    is_synced: !!n.is_synced, is_deleted: !!n.is_deleted, is_pinned: !!n.is_pinned, version_history: n.versions,
  }));
  fs.writeFileSync(path.join(nat, 'Documents', 'notes.json'), JSON.stringify(rows));
  fs.writeFileSync(path.join(nat, 'Documents', 'settings.json'), JSON.stringify(settings));
  fs.writeFileSync(path.join(nat, 'Documents', 'auth.json'), JSON.stringify(user));
}
console.log(`seeded ${notes.length} notes (${THEME})`);
