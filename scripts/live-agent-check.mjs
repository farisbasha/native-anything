// Live check of one agent CLI against `rwa mcp`: the agent must call pack_list through the server and name the packs.
//   node scripts/live-agent-check.mjs claude|codex [--model <m>]
// Needs the agent installed and logged in (it spends a few cents of that agent's quota) and `npm run build` done.
// Record the result (agent, version, date) in docs/agents.md. Not run in CI: CI runs scripts/smoke-mcp.mjs instead.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const [agent, ...rest] = process.argv.slice(2);
const model = rest[0] === '--model' ? rest[1] : undefined;
const prompt =
  'Call the rewrite-anything MCP tool pack_list (no arguments) and reply with only the pack ids, comma separated.';
const want = fs.readdirSync(path.join(root, 'packs'));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-live-'));

let r;
if (agent === 'claude') {
  const cfg = path.join(work, 'mcp.json');
  fs.writeFileSync(cfg, JSON.stringify({ mcpServers: { 'rewrite-anything': { command: 'node', args: [cli, 'mcp'] } } }));
  r = spawnSync(
    'claude',
    ['-p', prompt, '--mcp-config', cfg, '--strict-mcp-config', '--allowedTools', 'mcp__rewrite-anything__pack_list', ...(model ? ['--model', model] : [])],
    { cwd: work, encoding: 'utf8' },
  );
} else if (agent === 'codex') {
  r = spawnSync(
    'codex',
    [
      'exec',
      '--skip-git-repo-check',
      '-s',
      'read-only',
      ...(model ? ['-m', model] : []),
      '-c',
      'mcp_servers.rewrite-anything.command="node"',
      '-c',
      `mcp_servers.rewrite-anything.args=[${JSON.stringify(cli)},"mcp"]`,
      prompt,
    ],
    { cwd: work, encoding: 'utf8' },
  );
} else {
  console.error('usage: node scripts/live-agent-check.mjs claude|codex [--model <m>]');
  process.exit(2);
}
let version = '?';
try {
  version = execFileSync(agent, ['--version'], { encoding: 'utf8' }).trim();
} catch {}
const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
const missing = want.filter((id) => !out.includes(id));
fs.rmSync(work, { recursive: true, force: true });
if (r.error || missing.length) {
  console.log(out.split('\n').slice(-12).join('\n'));
  console.log(`\nFAIL ${agent} ${version}: ${r.error ? String(r.error) : `answer misses ${missing.join(', ')}`}`);
  process.exit(1);
}
console.log(`PASS ${agent} ${version} called pack_list and named ${want.length} packs (${new Date().toISOString().slice(0, 10)})`);
