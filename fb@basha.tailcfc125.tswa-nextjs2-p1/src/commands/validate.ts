import type { Values } from '../cli-options.js';
import { recordAcceptance } from '../core/harness/accept.js';
import { renderValidation, validateArtifactFile } from '../core/harness/artifacts.js';
import { actor } from '../core/harness/journal.js';

/**
 * `rwa validate <file>... [--dir <root>] [--json]`: checks a file of a migration (plan.json, mapping.json,
 * discovery.json, journal.jsonl, state, next, hand-over) by its `schema` field: the schema, then the cross-field
 * checks (coverage G4, mapping G12, quotes G1). Every issue has a code, a JSON pointer and a fix line. Exit 1 on any
 * error. In a started migration a clean discovery.json, plan.json or mapping.json is recorded in the journal
 * (`artifact-accepted`). Guide: docs/validate.md.
 */
export function cmdValidate(values: Values, rest: string[]): number {
  if (rest.length === 0) throw new Error('usage: rwa validate <file>... [--dir <project root>] [--json]');
  const all = rest.map((f) => validateArtifactFile(f, { root: values.dir }));
  // in a started migration, a clean discovery, plan or mapping file is recorded (gates G1, G4, G12)
  for (const v of all) recordAcceptance(v, actor());
  if (values.json) console.log(JSON.stringify(all.length === 1 ? all[0] : all, null, 2));
  else for (const v of all) process.stdout.write(renderValidation(v));
  return all.every((v) => v.ok) ? 0 : 1;
}
