import fs from 'node:fs';
import path from 'node:path';
import type { ApiConfig } from '../types.js';

/**
 * `chain.varsFile`: a JSON object of variables (`{ "act_upload": "7f3a..." }`) that the rig writes while it builds or
 * starts the sides (build-specific ids such as server-action ids). Read once per `rwa prove api`, right after `start`.
 * They sit below `chain.vars` and above the variables a corpus importer brought. Throws a message that says what to fix.
 */
export function loadVarsFile(cfg: ApiConfig): Record<string, string> {
  const rel = cfg.chain.varsFile;
  if (!rel) return {};
  const file = path.resolve(cfg.root, rel);
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    throw new Error(
      `chain.varsFile ${file} does not exist. The rig must write it before the runs start (for example \`rig.sh up\` writes $RIG_DIR/vars.json), or remove chain.varsFile.`,
    );
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error(
      `chain.varsFile ${file} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  if (!json || typeof json !== 'object' || Array.isArray(json))
    throw new Error(`chain.varsFile ${file} must be a JSON object of name: value pairs`);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(json)) {
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean')
      throw new Error(`chain.varsFile ${file}: "${k}" must be a string, number or true/false`);
    out[k] = String(v);
  }
  return out;
}
