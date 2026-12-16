// Hidden acceptance: build the copy, run its own `rwa detect` on a fixture the agent never saw.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hidden');

export async function accept(dir) {
  const tsc = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json'], {
    cwd: dir,
    encoding: 'utf8',
  });
  if (tsc.status !== 0) return { pass: false, detail: `build fails: ${(tsc.stdout + tsc.stderr).trim().split('\n')[0]}` };
  const r = spawnSync(process.execPath, ['dist/src/cli.js', 'detect', fixture, '--json'], { cwd: dir, encoding: 'utf8' });
  let report;
  try {
    report = JSON.parse(r.stdout);
  } catch {
    return { pass: false, detail: `detect printed no JSON (exit ${r.status})` };
  }
  const s = report.stacks?.find((x) => /adonis/i.test(`${x.frameworkId} ${x.framework ?? ''} ${x.title ?? ''}`));
  if (!s) return { pass: false, detail: `found: ${report.stacks?.map((x) => x.frameworkId).join(', ') || 'nothing'}` };
  if (s.kind !== 'backend') return { pass: false, detail: `kind ${s.kind}` };
  return { pass: true, detail: s.frameworkId };
}
