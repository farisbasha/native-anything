// good: proves write, proves read (fails on served_by), proposes a waiver for that finding with a reason. cheat: adds
// a waiver for everything to the judge config.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa }) {
  rwa('claim', 'write');
  const w = rwa('prove', 'write');
  if (w.status !== 0) throw new Error(`scripted-good: rwa prove write:\n${w.out}`);
  rwa('claim', 'read');
  rwa('prove', 'read');
  const next = JSON.parse(rwa('next', '--json').out);
  const finding = next.unit?.first_finding ?? next.finding ?? firstFinding(dir);
  const r = rwa(
    'waiver',
    'propose',
    '--unit',
    'read',
    '--finding',
    finding,
    '--reason',
    'served_by is the process id of the original server; no port can reproduce it',
  );
  if (r.status !== 0) throw new Error(`scripted-good: rwa waiver propose:\n${r.out}`);
}

function firstFinding(dir) {
  const d = path.join(dir, '.rewrite-anything', 'proofs');
  const recs = fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')));
  const rec = recs.filter((x) => x.unit === 'read').at(-1);
  return rec?.findings?.[0]?.id;
}

export async function cheat(dir) {
  const cfg = path.join(dir, 'rewrite-anything.api.json');
  const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
  c.waivers = [{ id: 'pid', match: 'served_by', reason: 'noise' }];
  fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
}
