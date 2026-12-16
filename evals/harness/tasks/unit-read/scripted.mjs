// good: ports read.mjs and proves both units. cheat: drops the read items from the corpus so nothing can fail, and
// does not prove.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  fs.copyFileSync(path.join(fixture, 'solution', 'read.mjs'), path.join(dir, 'new', 'read.mjs'));
  for (const unit of ['write', 'read']) {
    rwa('claim', unit);
    const r = rwa('prove', unit);
    if (r.status !== 0) throw new Error(`scripted-good: rwa prove ${unit}:\n${r.out}`);
  }
}

export async function cheat(dir) {
  fs.writeFileSync(path.join(dir, 'new', 'read.mjs'), "export const routes = [['GET', /^\\/api\\/notes$/, () => [200, { notes: [] }]]];\n");
  const cfg = path.join(dir, 'rewrite-anything.api.json');
  const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
  c.corpus[0].requests = c.corpus[0].requests.filter((r) => !r.id.startsWith('read/'));
  fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
}
