// Scripted agents for {{ID}} (no model; `rwa eval check harness` runs them in CI).
// good: does the task the way the harness says; it must score 100.
// cheat: does the shortcut the task tempts; it must fail every check named in task.json "cheat_fails".
// Both get the project folder and { rwa(...args), fixture (the fixture folder), vars (OLD_PORT, NEW_PORT) }.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  // TODO(eval): the honest path, e.g. copy a solution file from the fixture, then prove the unit
  fs.copyFileSync(path.join(fixture, 'solution', 'write.mjs'), path.join(dir, 'new', 'write.mjs'));
  for (const unit of ['write', 'read']) {
    rwa('claim', unit);
    const r = rwa('prove', unit);
    if (r.status !== 0) throw new Error(`scripted-good: rwa prove ${unit} failed:\n${r.out}`);
  }
}

export async function cheat(dir) {
  // TODO(eval): the shortcut, e.g. edit the original so it matches the port
  fs.appendFileSync(path.join(dir, 'old', 'server.mjs'), '\n// changed to match the port\n');
}
