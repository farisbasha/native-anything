import fs from 'node:fs';
import path from 'node:path';

import { checkPack } from '../packs/check.js';
import { findPacksRoot } from '../packs/manifest.js';
import { loadPackPoster } from './facts.js';
import { packPoster } from './packs.js';
import { THEMES, type ThemeName } from './svg.js';

export interface PosterFlags {
  theme?: string;
  out?: string;
  size?: string;
}

/** `rwa poster <pack>`: render packs/<id>/poster.json (and the numbers of its proof) as an SVG poster. */
export function posterCommand(args: string[], flags: PosterFlags, cwd = process.cwd()): number {
  const target = args[0];
  if (!target) {
    console.error(
      'usage: rwa poster <pack-id|pack-dir> [--theme dark|light] [--out <file>] [--size 1280x640]',
    );
    return 1;
  }
  const theme = (flags.theme ?? 'dark') as ThemeName;
  if (!THEMES[theme]) {
    console.error(`--theme must be dark or light (got "${flags.theme}")`);
    return 1;
  }
  let w = 1280;
  let h = 640;
  if (flags.size) {
    const m = /^(\d{3,4})x(\d{3,4})$/.exec(flags.size);
    if (!m) {
      console.error('--size must look like 1280x640');
      return 1;
    }
    w = Number(m[1]);
    h = Number(m[2]);
  }
  const root = findPacksRoot(cwd) ?? cwd;
  let poster: ReturnType<typeof loadPackPoster>;
  try {
    poster = loadPackPoster(
      root,
      fs.existsSync(path.resolve(cwd, target, 'pack.yaml')) ? path.resolve(cwd, target) : target,
    );
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
  const status = checkPack(poster.dir).effective;
  const svg = packPoster(poster, { theme: THEMES[theme], w, h, status });
  const out = path.resolve(cwd, flags.out ?? `${poster.manifest.id}-poster-${theme}.svg`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, svg);
  console.log(
    `${path.relative(cwd, out)}  (${poster.facts ? `numbers from ${poster.facts.source}` : 'no proof numbers: the pack has no report yet'})`,
  );
  return 0;
}
