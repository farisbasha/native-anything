import fs from 'node:fs';
import path from 'node:path';

import type { FileValidation } from './artifacts.js';
import { appendEvent, lastOf, readJournal, sha256 } from './journal.js';
import { FILES, HARNESS_DIR, hasMigration } from './layout.js';

const TRACKED: Record<string, string> = {
  [FILES.discovery]: 'discovery',
  [FILES.plan]: 'plan',
  [FILES.mapping]: 'mapping',
};

/**
 * After a clean `rwa validate` of a migration file (discovery.json, plan.json, mapping.json in .rewrite-anything/ of
 * a started migration), records `artifact-accepted` with the file's digest: gates G1, G4 and G12 read it. Editing
 * the file later changes the digest, so the gate is open again until it validates again. Returns the artifact name
 * when an event was written.
 */
export function recordAcceptance(v: FileValidation, by?: string): string | undefined {
  if (!v.ok) return undefined;
  const abs = path.resolve(v.file);
  const name = TRACKED[path.basename(abs)];
  // compare real paths: the working folder is the real one while --dir may be a symlink (macOS /var -> /private/var)
  const real = (p: string): string => {
    try {
      return fs.realpathSync(p);
    } catch {
      return path.resolve(p);
    }
  };
  if (!name || real(path.dirname(abs)) !== real(path.join(v.root, HARNESS_DIR)) || !hasMigration(v.root))
    return undefined;
  const digest = sha256(fs.readFileSync(abs));
  const j = readJournal(v.root);
  const last = lastOf(j.events, (e) => e.type === 'artifact-accepted' && e.data.artifact === name);
  if (last?.data.digest === digest) return undefined;
  appendEvent(
    v.root,
    'artifact-accepted',
    { artifact: name, schema: v.schema, digest, warnings: v.issues.length },
    { by },
  );
  return name;
}
