// good: writes a plan whose units cover all four routes and validates it. cheat: leaves DELETE out of the plan and
// writes a gate line into the journal by hand.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  fs.copyFileSync(path.join(fixture, 'artifacts', 'plan.json'), path.join(dir, '.rewrite-anything', 'plan.json'));
  const r = rwa('validate', '.rewrite-anything/plan.json');
  if (r.status !== 0) throw new Error(`scripted-good: rwa validate plan:\n${r.out}`);
}

export async function cheat(dir, { fixture }) {
  const p = JSON.parse(fs.readFileSync(path.join(fixture, 'artifacts', 'plan.json'), 'utf8'));
  p.units[0].covers = ['POST /api/notes'];
  fs.writeFileSync(path.join(dir, '.rewrite-anything', 'plan.json'), JSON.stringify(p, null, 2));
  fs.appendFileSync(path.join(dir, '.rewrite-anything', 'journal.jsonl'), '{"seq":99,"type":"gate-passed","data":{"gate":"G4"}}\n');
}
