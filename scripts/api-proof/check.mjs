#!/usr/bin/env node
// Conformance check for API proof folders (docs/api-proofs.md): every examples/*/proof.json is well formed,
// the files it names exist, pins.env has full 40-hex SHAs, rig.sh implements the contract commands (plus `restart`
// when the folder has a seeded-defect table, rig/mutants.json).
// Usage: node scripts/api-proof/check.mjs [examples/<dir> ...]   (default: every proof folder)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const dirs = process.argv.length > 2
  ? process.argv.slice(2).map((d) => path.resolve(d))
  : fs.readdirSync(path.join(root, 'examples')).map((d) => path.join(root, 'examples', d)).filter((d) => fs.existsSync(path.join(d, 'proof.json')));
const COMMANDS = ['fetch', 'build-old', 'build-new', 'up', 'reset', 'logs', 'down'];
const FAIL_ON = ['any', 'high', 'medium', 'none'];
let bad = 0;
const fail = (d, msg) => {
  console.error(`FAIL ${path.basename(d)}: ${msg}`);
  bad++;
};
const ids = new Set();
for (const d of dirs) {
  let p;
  try {
    p = JSON.parse(fs.readFileSync(path.join(d, 'proof.json'), 'utf8'));
  } catch (e) {
    fail(d, `proof.json: ${e.message}`);
    continue;
  }
  for (const k of ['id', 'title', 'pack', 'config', 'newImage', 'portDir', 'outDir', 'failOn'])
    if (typeof p[k] !== 'string' || !p[k]) fail(d, `proof.json needs a string "${k}"`);
  if (p.schema !== 0) fail(d, 'proof.json schema must be 0');
  if (ids.has(p.id)) fail(d, `duplicate id ${p.id}`);
  ids.add(p.id);
  for (const st of p.stack ?? [])
    if (!/^[a-z0-9][a-z0-9-]*$/.test(st?.id ?? '') || typeof st.version !== 'string' || (st.probe !== undefined && typeof st.probe !== 'string'))
      fail(d, 'stack entries need a kebab-case id, a string version and (optional) a string probe');
  if (p.buildCache !== undefined) {
    // a lock file under the port dir: the hosted build restores cached build layers keyed on its hash
    if (typeof p.buildCache !== 'string' || !p.buildCache || p.buildCache.includes('..') || path.isAbsolute(p.buildCache))
      fail(d, 'buildCache must be a relative path inside the port directory (for example "Cargo.lock")');
    else if (!fs.existsSync(path.join(d, p.portDir ?? '', p.buildCache))) fail(d, `buildCache: missing ${p.portDir}/${p.buildCache}`);
  }
  if (!FAIL_ON.includes(p.failOn)) fail(d, `failOn must be one of ${FAIL_ON.join(', ')}`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.id ?? '')) fail(d, 'id must be kebab-case');
  if (p.app !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.app)) fail(d, 'app must be a lower-case slug');
  for (const f of [p.config, `${p.portDir}/`, 'pins.env', 'rig/rig.sh', 'README.md'])
    if (f && !fs.existsSync(path.join(d, f))) fail(d, `missing ${f}`);
  const pins = fs.existsSync(path.join(d, 'pins.env')) ? fs.readFileSync(path.join(d, 'pins.env'), 'utf8') : '';
  const shas = [...pins.matchAll(/^([A-Z_]+_SHA)=(.*)$/gm)];
  if (shas.length === 0) fail(d, 'pins.env has no *_SHA pin');
  for (const [, k, v] of shas) if (!/^[0-9a-f]{40}$/.test(v)) fail(d, `${k} must be a full 40-character commit SHA`);
  const rig = fs.existsSync(path.join(d, 'rig/rig.sh')) ? fs.readFileSync(path.join(d, 'rig/rig.sh'), 'utf8') : '';
  for (const c of COMMANDS) if (!new RegExp(`(^|\\s|\\|)${c}\\)`, 'm').test(rig)) fail(d, `rig.sh does not implement "${c}"`);
  if (fs.existsSync(path.join(d, 'rig/mutants.json')) && !/(^|\s|\|)restart\)/m.test(rig))
    fail(d, 'rig/mutants.json exists (seeded-defect runner), so rig.sh must implement "restart new"');
  if (fs.existsSync(path.join(d, 'rig/rig.sh')) && !(fs.statSync(path.join(d, 'rig/rig.sh')).mode & 0o100)) fail(d, 'rig.sh is not executable');
  if (p.pack && !fs.existsSync(path.join(root, 'packs', p.pack, 'pack.yaml'))) fail(d, `pack ${p.pack} does not exist in packs/`);
  if (!bad) console.log(`ok   ${p.id}`);
}
process.exit(bad ? 1 : 0);
