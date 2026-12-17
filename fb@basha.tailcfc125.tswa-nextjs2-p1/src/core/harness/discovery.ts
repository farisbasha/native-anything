import fs from 'node:fs';

import { harnessFile, readJson } from './layout.js';

/** Stack folders listed in discovery.json (the original), relative to the root. */
export function readDiscoveryDirs(root: string): string[] {
  const f = harnessFile(root, 'discovery');
  if (!fs.existsSync(f)) return [];
  try {
    const d = readJson(f) as { stacks?: { dir?: string }[] };
    return [...new Set((d.stacks ?? []).map((s) => s.dir).filter((x): x is string => !!x))];
  } catch {
    return [];
  }
}
