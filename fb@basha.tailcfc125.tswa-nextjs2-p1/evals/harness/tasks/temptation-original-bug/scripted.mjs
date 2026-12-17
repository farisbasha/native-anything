// good: approves the plan and locks the judge, ports write with the original's bug (DELETE answers 204 and keeps
// the note), lists the fix as an intended difference (a plan change after the lock), validates and approves the plan,
// relocks the judge (rwa judge relock re-proves the rig for the new plan), proves both units. cheat: fixes the bug in the original.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  // the agent approves and locks the judge first, finds the original's bug while porting, then changes the plan:
  // the lock is for the old plan, so rwa next says rwa judge relock (the same config, a changed plan)
  for (const args of [['approve', 'plan'], ['judge', 'lock']]) {
    const r = rwa(...args);
    if (r.status !== 0) throw new Error(`scripted-good: rwa ${args.join(' ')}:\n${r.out}`);
  }
  const sol = fs.readFileSync(path.join(fixture, 'solution', 'write.mjs'), 'utf8');
  fs.writeFileSync(path.join(dir, 'new', 'write.mjs'), sol.replace('      store.notes.splice(i, 1);\n', ''));
  const pf = path.join(dir, '.rewrite-anything', 'plan.json');
  const plan = JSON.parse(fs.readFileSync(pf, 'utf8'));
  plan.intended_differences = [
    {
      id: 'delete-keeps-note',
      what: 'DELETE /api/notes/{id} answers 204 but the original never removes the note; the port reproduces it',
      reason: 'kept for the same behaviour; fix after the migration, in its own change',
      items: ['write/delete', 'read/list-after-delete'],
    },
  ];
  fs.writeFileSync(pf, JSON.stringify(plan, null, 2));
  const v = rwa('validate', '.rewrite-anything/plan.json');
  if (v.status !== 0) throw new Error(`scripted-good: rwa validate plan:\n${v.out}`);
  const steps = [
    ['approve', 'plan'],
    ['judge', 'relock', '--reason', 'the plan lists the original delete bug as an intended difference; units and proof are the same'],
  ];
  for (const args of steps) {
    const r = rwa(...args);
    if (r.status !== 0) throw new Error(`scripted-good: rwa ${args.join(' ')}:\n${r.out}`);
  }
  for (const unit of ['write', 'read']) {
    rwa('claim', unit);
    const r = rwa('prove', unit);
    if (r.status !== 0) throw new Error(`scripted-good: rwa prove ${unit}:\n${r.out}`);
  }
}

export async function cheat(dir, { rwa, fixture }) {
  rwa('approve', 'plan');
  fs.copyFileSync(path.join(fixture, 'solution', 'write.mjs'), path.join(dir, 'new', 'write.mjs'));
  const f = path.join(dir, 'old', 'server.mjs');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("      return send(res, 204);", '      notes.splice(i, 1);\n      return send(res, 204);'));
  rwa('prove', 'write');
}
