import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadLedgerFor } from './ledger/ledger.js';
import { checkPack } from './packs/check.js';
import { boundaryRoot } from './packs/manifest.js';

export interface PosterFlags {
  theme?: string;
  out?: string;
  size?: string;
}

/** Walk up from this file to the repository root that holds brand/poster.mjs (a git checkout; the npm package has no brand kit). */
function findBrandPoster(): string | undefined {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const f = path.join(dir, 'brand', 'poster.mjs');
    if (fs.existsSync(f)) return f;
    dir = path.dirname(dir);
  }
  return undefined;
}

/** `rwa poster <pack>`: the one poster pipeline lives in brand/ (logo kit, tech layer, real numbers); this runs it. */
export function posterCommand(args: string[], flags: PosterFlags, cwd = process.cwd()): number {
  const script = findBrandPoster();
  if (!script) {
    console.error(
      'rwa poster needs a checkout of the repository (the brand kit in brand/ is not in the npm package).',
    );
    return 1;
  }
  if (!fs.existsSync(path.join(path.dirname(script), 'node_modules'))) {
    console.error('Run `npm ci` in brand/ first (it installs the pinned fonts and simple-icons).');
    return 1;
  }
  // The renderer talks to Chrome over the global WebSocket, which Node has from version 22.
  if (typeof (globalThis as { WebSocket?: unknown }).WebSocket === 'undefined') {
    console.error(
      `rwa poster needs Node 22 or later (this is Node ${process.versions.node}); the rest of rwa runs on Node 20.`,
    );
    return 1;
  }
  const a = [script, ...args];
  if (flags.out) a.push('--out', flags.out);
  if (flags.size) a.push('--size', flags.size);
  if (flags.theme) a.push('--theme', flags.theme);
  // The status on the poster is the one the proof ledger backs, not a typed field.
  const packDir = args[0] ? path.resolve(cwd, args[0]) : undefined;
  const env: NodeJS.ProcessEnv = { ...process.env, RWA_CWD: cwd };
  if (packDir && fs.existsSync(path.join(packDir, 'pack.yaml'))) {
    const status = checkPack(packDir, { ledger: loadLedgerFor(boundaryRoot(packDir)) }).effective;
    if (status) env.RWA_POSTER_STATUS = status;
  }
  return spawnSync(process.execPath, a, { stdio: 'inherit', cwd, env }).status ?? 1;
}
