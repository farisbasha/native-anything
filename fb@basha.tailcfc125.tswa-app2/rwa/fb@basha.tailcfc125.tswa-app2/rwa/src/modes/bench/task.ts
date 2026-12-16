import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAgainst } from '../../core/schema/validate.js';
import { HOLDOUT_GENERATORS } from './holdout/index.js';
import { TASK_SCHEMA, type TaskCard } from './types.js';

export function benchDir(explicit?: string): string {
  if (explicit) return path.resolve(explicit);
  const here = path.dirname(fileURLToPath(import.meta.url));
  const cands = [
    path.resolve('bench'),
    path.resolve(here, '../../../../bench'),
    path.resolve(here, '../../../bench'),
  ];
  for (const c of cands) if (fs.existsSync(path.join(c, 'tasks'))) return c;
  throw new Error('bench/ folder not found: run from a clone of the repository or pass --bench <dir>');
}

export function loadTaskSchema(): object {
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const p of [
    path.resolve(here, '../../core/schema/bench-task.v0.json'),
    path.resolve(here, '../../../../src/core/schema/bench-task.v0.json'),
  ])
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  throw new Error('bench-task.v0.json not found');
}

export interface LoadedTask {
  card: TaskCard;
  dir: string;
  sha256: string;
}

export function listTasks(bench: string): string[] {
  const d = path.join(bench, 'tasks');
  return fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter((f) => fs.existsSync(path.join(d, f, 'task.json')))
        .sort()
    : [];
}

export function loadTask(bench: string, id: string): LoadedTask {
  const dir = path.join(bench, 'tasks', id);
  const file = path.join(dir, 'task.json');
  if (!fs.existsSync(file))
    throw new Error(
      `no task "${id}" in ${path.join(bench, 'tasks')} (have: ${listTasks(bench).join(', ') || 'none'})`,
    );
  const text = fs.readFileSync(file, 'utf8');
  const card = JSON.parse(text) as TaskCard;
  const errs = validateAgainst(card, loadTaskSchema());
  if (card.schema !== TASK_SCHEMA) errs.push(`schema must be ${TASK_SCHEMA}`);
  if (!HOLDOUT_GENERATORS[card.hidden?.generator])
    errs.push(`unknown hidden generator "${card.hidden?.generator}"`);
  if (card.id !== id) errs.push(`id "${card.id}" does not match folder "${id}"`);
  const w = card.scoring?.weights;
  if (w && w.visible + w.hidden <= 0) errs.push('scoring weights must add up to more than 0');
  if (errs.length) throw new Error(`invalid task card ${file}:\n  - ${errs.join('\n  - ')}`);
  return { card, dir, sha256: crypto.createHash('sha256').update(text).digest('hex') };
}
