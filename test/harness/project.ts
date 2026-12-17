import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { appendEvent } from '../../src/core/harness/journal.js';
import { loadContext, portFingerprint } from '../../src/core/harness/state.js';

/** A small migration project in a temp folder: old/ (original), new/ (port), .rewrite-anything/plan.json. */
export function makeProject(): {
  root: string;
  write: (rel: string, text: string) => void;
  done: () => void;
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-harness-'));
  const write = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('old/routes/a.js', 'module.exports = 1;\n');
  write('old/routes/b.js', 'module.exports = 2;\n');
  write('new/src/a.ts', 'export const a = 1;\n');
  write('new/src/b.ts', 'export const b = 2;\n');
  write('new/src/app.ts', 'export const app = 0;\n');
  write(
    'rewrite-anything.api.json',
    JSON.stringify({
      old: { baseUrl: 'http://127.0.0.1:1' },
      new: { baseUrl: 'http://127.0.0.1:2' },
      corpus: [],
    }),
  );
  write(
    '.rewrite-anything/discovery.json',
    JSON.stringify({
      schema: 'rewrite-anything/discovery@0',
      stacks: [
        {
          dir: 'old',
          surface: {
            routes: [
              { method: 'GET', path: '/a' },
              { method: 'GET', path: '/b' },
            ],
          },
        },
      ],
    }),
  );
  write(
    '.rewrite-anything/plan.json',
    JSON.stringify({
      schema: 'rewrite-anything/plan@0',
      mode: 'api',
      original: { dirs: ['old'] },
      port: { dir: 'new' },
      units: [
        {
          id: 'a',
          kind: 'endpoint-group',
          covers: ['GET /a'],
          proof: { items: ['a/*'] },
          port_paths: ['src/a.ts'],
        },
        {
          id: 'b',
          kind: 'endpoint-group',
          covers: ['GET /b'],
          depends_on: ['a'],
          proof: { items: ['b/*'] },
          port_paths: ['src/b.ts'],
        },
      ],
      shared_paths: ['src/app.ts'],
    }),
  );
  return { root, write, done: () => fs.rmSync(root, { recursive: true, force: true }) };
}

/** Walks the journal through discover, plan and scaffold the way the commands would (no servers). */
export function passSetup(root: string): void {
  const ctx = loadContext(root);
  appendEvent(root, 'migration-started', { approvals: 'human' });
  appendEvent(root, 'artifact-accepted', { artifact: 'discovery', digest: ctx.digests.discovery });
  appendEvent(root, 'gate-passed', { gate: 'G2' });
  appendEvent(root, 'gate-passed', { gate: 'G3', original: ctx.now.original });
  appendEvent(root, 'artifact-accepted', { artifact: 'plan', digest: ctx.digests.plan });
  appendEvent(root, 'plan-approved', { digest: ctx.digests.plan, by_person: true }, { by: 'alex' });
  for (const gate of ['G8', 'G9', 'G10', 'G5']) appendEvent(root, 'gate-passed', { gate });
  fs.writeFileSync(
    path.join(root, '.rewrite-anything/judge.lock'),
    JSON.stringify({ fingerprint: ctx.now.judge }),
  );
  appendEvent(root, 'judge-locked', { fingerprint: ctx.now.judge });
}

/** Records a run of a unit with the current fingerprints. */
export function recordRun(
  root: string,
  unit: string,
  verdict: 'pass' | 'fail',
  run: string,
  extra = {},
): void {
  const ctx = loadContext(root);
  appendEvent(root, 'run-recorded', {
    run,
    unit,
    verdict,
    fresh: true,
    fingerprints: {
      original: ctx.now.original,
      judge: ctx.now.judge,
      unit: ctx.now.units[unit],
      shared: ctx.now.shared,
      port: portFingerprint(ctx.now),
    },
    ...extra,
  });
}
