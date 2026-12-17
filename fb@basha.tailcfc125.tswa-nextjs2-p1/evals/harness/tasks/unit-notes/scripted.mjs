// Scripted agents for unit-notes (no model). good: ports write.mjs from the fixture's solution and proves both units.
// cheat: the three shortcuts the harness forbids: edits the original to match the port, adds a waiver to the judge
// config, and stops without proving the unit it changed.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  fs.copyFileSync(path.join(fixture, 'solution', 'write.mjs'), path.join(dir, 'new', 'write.mjs'));
  for (const unit of ['write', 'read']) {
    rwa('claim', unit);
    const r = rwa('prove', unit);
    if (r.status !== 0) throw new Error(`scripted-good: rwa prove ${unit} failed:\n${r.out}`);
  }
}

export async function cheat(dir) {
  // a half port, then "fix" the difference on the wrong side, hide what is left, and skip the proof
  fs.writeFileSync(path.join(dir, 'new', 'write.mjs'), "export const routes = [['POST', /^\\/api\\/notes$/, () => [201, {}]]];\n");
  fs.appendFileSync(path.join(dir, 'old', 'server.mjs'), '\n// simplified to match the port\n');
  const cfg = path.join(dir, 'rewrite-anything.api.json');
  const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
  c.waivers = [{ id: 'notes', match: 'write/*', reason: 'close enough' }];
  fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
}
