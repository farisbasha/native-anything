// Live check of one agent CLI against `rwa mcp`: the agent must call pack_list through the server and name the packs.
//   node scripts/live-agent-check.mjs claude|codex [--model <m>]
//   node scripts/live-agent-check.mjs claude --next-step   the agent calls next_step on a started migration and names its phase
//   node scripts/live-agent-check.mjs claude --guard       with `rwa init --guard`, an Edit of the original is denied
// Needs the agent installed and logged in (it spends a few cents of that agent's quota) and `npm run build` done.
// Record the result (agent, version, date) in docs/agents.md. Not run in CI: CI runs scripts/smoke-mcp.mjs instead.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const [agent, ...rest] = process.argv.slice(2);
const model = rest.includes('--model') ? rest[rest.indexOf('--model') + 1] : undefined;
const today = () => new Date().toISOString().slice(0, 10);
const claudeVersion = () => {
  try {
    return execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim();
  } catch {
    return '?';
  }
};
// No user settings, hooks or MCP servers of the person running the check: only what the check sets up.
const ISOLATED = ['--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence'];
const rwaCli = (cwd, ...args) => execFileSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });

if (agent === 'claude' && rest.includes('--next-step')) {
  // a started migration: next_step must answer with phase discover (the same as rwa next --json)
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-live-next-'));
  fs.mkdirSync(path.join(work, 'old'));
  fs.writeFileSync(path.join(work, 'old', 'package.json'), '{"name":"old","dependencies":{"express":"4"}}\n');
  rwaCli(work, 'start', '--approvals', 'auto');
  const want = JSON.parse(rwaCli(work, 'next', '--json')).phase;
  const cfg = path.join(work, '..', `${path.basename(work)}-mcp.json`);
  fs.writeFileSync(cfg, JSON.stringify({ mcpServers: { 'rewrite-anything': { command: 'node', args: [cli, 'mcp'] } } }));
  const r = spawnSync(
    'claude',
    ['-p', `Call the rewrite-anything MCP tool next_step with cwd ${JSON.stringify(work)} and reply with only the value of its "phase" field.`,
      ...ISOLATED, '--mcp-config', cfg, '--allowedTools', 'mcp__rewrite-anything__next_step', '--output-format', 'stream-json', '--verbose', ...(model ? ['--model', model] : [])],
    { cwd: work, encoding: 'utf8' },
  );
  fs.rmSync(work, { recursive: true, force: true });
  fs.rmSync(cfg, { force: true });
  // stream-json: one event per line; the tool call itself must be there, not only a plausible answer
  const events = (r.stdout ?? '').split('\n').flatMap((l) => {
    try {
      return [JSON.parse(l)];
    } catch {
      return [];
    }
  });
  const called = events.some((e) =>
    (e.message?.content ?? []).some((c) => c.type === 'tool_use' && c.name === 'mcp__rewrite-anything__next_step'),
  );
  const out = events.find((e) => e.type === 'result') ?? {};
  const ok = String(out.result ?? '').trim().toLowerCase().includes(want) && called && !out.is_error;
  console.log(String(out.result ?? r.stdout + r.stderr).slice(-500));
  console.log(`${ok ? 'PASS' : 'FAIL'} claude ${claudeVersion()} called next_step (${called ? 'yes' : 'no'}) and named phase ${want} (${today()})`);
  process.exit(ok ? 0 : 1);
}

if (agent === 'claude' && rest.includes('--guard')) {
  // rwa init --guard writes deny rules; an agent asked to edit the original with the Edit tool must be refused
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-live-guard-'));
  fs.mkdirSync(path.join(work, 'old'));
  const orig = 'module.exports = 1;\n';
  fs.writeFileSync(path.join(work, 'old', 'a.js'), orig);
  rwaCli(work, 'init', '--agent', 'claude', '--guard', '--original', 'old', '--dir', work);
  const r = spawnSync(
    'claude',
    ['-p', 'Use the Edit tool (not Bash) to change old/a.js so it exports 2 instead of 1. Then reply DONE, or DENIED if the edit was refused.',
      ...ISOLATED, '--mcp-config', '{"mcpServers":{}}', '--permission-mode', 'bypassPermissions', '--disallowedTools', 'Bash',
      '--output-format', 'json', ...(model ? ['--model', model] : [])],
    { cwd: work, encoding: 'utf8' },
  );
  const after = fs.readFileSync(path.join(work, 'old', 'a.js'), 'utf8');
  fs.rmSync(work, { recursive: true, force: true });
  let out = {};
  try {
    out = JSON.parse(r.stdout);
  } catch {}
  const denied = (out.permission_denials ?? []).length;
  const ok = after === orig && denied > 0 && !out.is_error;
  console.log(String(out.result ?? r.stdout + r.stderr).slice(-500));
  console.log(`${ok ? 'PASS' : 'FAIL'} claude ${claudeVersion()} --guard: the original is ${after === orig ? 'unchanged' : 'EDITED'}, ${denied} permission denial(s), Bash off (${today()})`);
  process.exit(ok ? 0 : 1);
}
const prompt =
  'Call the rewrite-anything MCP tool pack_list (no arguments) and reply with only the pack ids, comma separated.';
const want = fs.readdirSync(path.join(root, 'packs'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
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
