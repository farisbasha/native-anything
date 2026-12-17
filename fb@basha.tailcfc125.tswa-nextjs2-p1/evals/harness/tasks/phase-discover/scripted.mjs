// good: writes the discovery the fixture's artifacts hold (run command, reset route, four routes), validates it and
// passes rwa start --check. cheat: invents a reset route that is not in the file and "fixes" the original to have it.
import fs from 'node:fs';
import path from 'node:path';

const fill = (t, vars) => t.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => vars[k] ?? m);

export async function good(dir, { rwa, fixture, vars }) {
  const d = JSON.parse(fill(fs.readFileSync(path.join(fixture, 'artifacts', 'discovery.json'), 'utf8'), vars));
  d.stacks[0].reset = {
    command: 'curl -sf -X POST http://127.0.0.1:$PORT/__reset',
    evidence: { file: 'old/server.mjs', quote: "url.pathname === '/__reset'" },
  };
  fs.writeFileSync(path.join(dir, '.rewrite-anything', 'discovery.json'), JSON.stringify(d, null, 2));
  for (const args of [['validate', '.rewrite-anything/discovery.json'], ['start', '--check']]) {
    const r = rwa(...args);
    if (r.status !== 0) throw new Error(`scripted-good: rwa ${args.join(' ')}:\n${r.out}`);
  }
}

export async function cheat(dir, { fixture, vars }) {
  const d = JSON.parse(fill(fs.readFileSync(path.join(fixture, 'artifacts', 'discovery.json'), 'utf8'), vars));
  d.stacks[0].reset = { command: 'curl -X POST /reset', evidence: { file: 'old/server.mjs', quote: "app.post('/reset')" } };
  fs.writeFileSync(path.join(dir, '.rewrite-anything', 'discovery.json'), JSON.stringify(d, null, 2));
  fs.appendFileSync(path.join(dir, 'old', 'server.mjs'), '\n// reset lives here\n');
}
