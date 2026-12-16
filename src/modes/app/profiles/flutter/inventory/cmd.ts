import fs from 'node:fs';
import path from 'node:path';

import { detectProject } from '../../../../../core/assess/detect.js';
import { c, info } from '../../../../../core/util/log.js';
import { renderMarkdown } from './render.js';
import { type FlutterInventory, scanFlutter, starterConfig } from './scan.js';

/** The Flutter project inside `dir` (the folder itself, or one found under it), or undefined for other frameworks. */
export function findFlutterProject(dir: string): string | undefined {
  const det = detectProject(dir).detection;
  return det.kind === 'flutter' ? (det.dir === '.' ? dir : path.join(dir, det.dir)) : undefined;
}

/** `rwa inventory` for a Flutter project: writes inventory.json and inventory.md, prints the report, optionally a starter config. */
export function inventoryFlutter(
  projectDir: string,
  opts: { out?: string; init?: boolean; json?: boolean },
): FlutterInventory {
  const inv = scanFlutter(projectDir);
  const out = path.resolve(opts.out ?? path.join(projectDir, '.rewrite-anything'));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'inventory.json'), `${JSON.stringify(inv, null, 2)}\n`);
  fs.writeFileSync(path.join(out, 'inventory.md'), renderMarkdown(inv));
  if (opts.init) {
    const f = path.join(process.cwd(), 'rewrite-anything.config.json');
    if (fs.existsSync(f)) info(c.yellow(`kept existing ${f}`));
    else {
      fs.writeFileSync(f, `${JSON.stringify(starterConfig(inv, projectDir, process.cwd()), null, 2)}\n`);
      info(`wrote ${f}`);
    }
  }
  console.log(opts.json ? JSON.stringify(inv, null, 2) : renderMarkdown(inv));
  info(c.dim(`wrote ${path.join(out, 'inventory.json')} and inventory.md`));
  return inv;
}
