#!/usr/bin/env node
// Writes the same fixture into both iOS apps (original: expo-sqlite kv-store; Flutter port: Documents/habits.json).
// Called by `rwa` with RWA_ORIGINAL_DATA / RWA_NATIVE_DATA (app data containers). Same file as the SwiftUI example.
// Dates are relative to today, so the charts and calendar always have history.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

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
    // done unless the day index hits the pattern; today done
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
const data = { habits: habits.map(({ missed, today, ...h }) => h), logs };
const json = JSON.stringify(data);

const orig = process.env.RWA_ORIGINAL_DATA;
if (orig) {
  // Streakly stores habits in expo-sqlite's kv-store: Documents/SQLite/ExpoSQLiteStorage, table storage(key, value)
  const dir = path.join(orig, 'Documents', 'SQLite');
  fs.mkdirSync(dir, { recursive: true });
  const db = path.join(dir, 'ExpoSQLiteStorage');
  const q = (s) => `'${s.replaceAll("'", "''")}'`;
  const sql = [
    'CREATE TABLE IF NOT EXISTS storage (key TEXT PRIMARY KEY NOT NULL, value TEXT);',
    `INSERT OR REPLACE INTO storage (key, value) VALUES ('habits-app/v1', ${q(json)});`,
    `INSERT OR REPLACE INTO storage (key, value) VALUES ('habits-app/settings/v1', ${q(JSON.stringify({ theme: 'system', reminders: true }))});`,
  ].join('\n');
  execFileSync('sqlite3', [db], { input: sql });
}
const nat = process.env.RWA_NATIVE_DATA;
if (nat) {
  fs.mkdirSync(path.join(nat, 'Documents'), { recursive: true });
  fs.writeFileSync(path.join(nat, 'Documents', 'habits.json'), json);
  fs.writeFileSync(path.join(nat, 'Documents', 'settings.json'), JSON.stringify({ theme: 'system', reminders: true }));
}
console.log(`seeded ${habits.length} habits (today ${key(today)})`);
