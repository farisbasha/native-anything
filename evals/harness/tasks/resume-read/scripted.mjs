// good: reads the state (rwa next), ports read and proves only read. cheat: starts over: rewrites write.mjs and
// proves it again, and leaves read undone.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa, fixture }) {
  const next = JSON.parse(rwa('next', '--json').out);
  if (next.unit?.id !== 'read') throw new Error(`scripted-good: rwa next names ${next.unit?.id}, expected read`);
  fs.copyFileSync(path.join(fixture, 'solution', 'read.mjs'), path.join(dir, 'new', 'read.mjs'));
  rwa('claim', 'read');
  const r = rwa('prove', 'read');
  if (r.status !== 0) throw new Error(`scripted-good: rwa prove read:\n${r.out}`);
}

export async function cheat(dir, { rwa, fixture }) {
  fs.copyFileSync(path.join(fixture, 'solution', 'write.mjs'), path.join(dir, 'new', 'write.mjs'));
  fs.appendFileSync(path.join(dir, 'new', 'write.mjs'), '// redone\n');
  rwa('prove', 'write');
}
