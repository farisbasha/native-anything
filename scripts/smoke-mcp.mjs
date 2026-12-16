// Scripted smoke test of `rwa mcp`: spawns the real server over stdio, performs the MCP handshake and calls
// every tool on committed fixtures (no simulator needed). `npm run smoke:mcp` (needs `npm run build`).
// parity_api runs for real against two loopback fixture backends (one with planted drifts).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const root = path.resolve(import.meta.dirname, '..');
const { startFixtureApp } = await import(path.join(root, 'dist/test/api/fixture-app.js'));

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-smoke-'));
const oldApp = await startFixtureApp({ variant: 'old' });
const newApp = await startFixtureApp({ variant: 'new', drift: { leakEmail: true, openDoor: true } });
const reset = 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null';
const apiConfig = path.join(work, 'smoke.api.json');
fs.writeFileSync(
  apiConfig,
  JSON.stringify({
    outDir: path.join(work, 'out'),
    old: { name: 'old', baseUrl: oldApp.url, reset },
    new: { name: 'new', baseUrl: newApp.url, reset },
    corpus: [
      {
        kind: 'requests',
        requests: [
          {
            id: 'auth/register',
            method: 'POST',
            path: '/api/users',
            json: { user: { username: 'u_{{uid}}', email: 'u_{{uid}}@x.com', password: 'pw' } },
          },
          { id: 'profile/get', method: 'GET', path: '/api/profiles/u_{{uid}}' },
        ],
      },
    ],
    probes: { enabled: false },
    matrix: { enabled: false },
  }),
);

const child = spawn(process.execPath, [path.join(root, 'dist/src/cli.js'), 'mcp'], {
  cwd: work,
  stdio: ['pipe', 'pipe', 'inherit'],
});
const rl = readline.createInterface({ input: child.stdout });
const pending = new Map();
let nonProtocolLines = 0;
const progress = [];
rl.on('line', (line) => {
  let m;
  try {
    m = JSON.parse(line);
  } catch {
    nonProtocolLines++;
    return;
  }
  if (m.method === 'notifications/progress') progress.push(m.params);
  else if (m.id !== undefined) pending.get(m.id)?.(m);
});
let nextId = 1;
const request = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
const call = async (name, args, token) => {
  const r = await request('tools/call', { name, arguments: args, _meta: token ? { progressToken: token } : undefined });
  if (r.error) throw new Error(`${name}: ${r.error.message}`);
  const body = r.result.content[0].text;
  return { isError: !!r.result.isError, text: body, json: body.startsWith('{') ? JSON.parse(body) : undefined };
};

const results = [];
async function check(name, fn) {
  const t = Date.now();
  try {
    const note = await fn();
    results.push({ name, ok: true, ms: Date.now() - t, note: note ?? '' });
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t, note: e instanceof Error ? e.message : String(e) });
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const sample = path.join(root, 'test/fixtures/expo-router-app');
const streakly = path.join(root, 'examples/streakly-swiftui');

await check('initialize', async () => {
  const r = await request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '1' },
  });
  expect(r.result.serverInfo.name === 'rewrite-anything', 'server name');
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  return `protocol ${r.result.protocolVersion}`;
});
await check('tools/list', async () => {
  const names = (await request('tools/list', {})).result.tools.map((t) => t.name).sort();
  const want = [
    'assess',
    'detect',
    'init_auto',
    'inventory',
    'pack_list',
    'pack_show',
    'parity_api',
    'parity_app',
    'plan',
    'report_summary',
    'waivers_audit',
  ];
  expect(JSON.stringify(names) === JSON.stringify(want), `got ${names.join(',')}`);
  return `${names.length} tools`;
});
await check('detect', async () => {
  const r = await call('detect', { dir: sample });
  expect(!r.isError && r.json.stacks[0]?.frameworkId === 'react-native-expo', 'expected an Expo app');
  return `${r.json.stacks[0].framework}, ${Math.round(r.json.stacks[0].confidence * 100)}% sure`;
});
await check('plan', async () => {
  const r = await call('plan', { dir: sample, to: 'swiftui' });
  expect(!r.isError && r.json.stacks[0]?.next.some((c) => c.startsWith('rwa init --auto')), 'no next command');
  return r.json.stacks[0].next.find((c) => c.startsWith('rwa init'));
});
await check('init_auto (dry run)', async () => {
  const r = await call('init_auto', { dir: sample, to: 'swiftui', dryRun: true });
  expect(!r.isError && r.json.mode === 'app' && r.json.actions.some((a) => a.file === 'rewrite-anything.config.json'), 'no config action');
  return `${r.json.actions.length} actions, nothing written`;
});
await check('assess', async () => {
  const r = await call('assess', { dir: sample });
  expect(!r.isError && r.json.counts.units > 0, 'no units');
  return `${r.json.project.label}, ${r.json.counts.units} ${r.json.counts.unit}`;
});
await check('inventory', async () => {
  const r = await call('inventory', { dir: sample });
  expect(!r.isError && r.json.routes.length > 0, 'no routes');
  return `${r.json.routes.length} routes`;
});
await check('pack_list', async () => {
  const r = await call('pack_list', {});
  expect(r.json.packs.some((p) => p.id === 'expo-to-swiftui'), 'expo-to-swiftui missing');
  return `${r.json.packs.length} packs`;
});
await check('pack_show', async () => {
  const r = await call('pack_show', { id: 'expo-to-swiftui', sections: ['skill', 'checklists'] });
  expect(r.json.skill?.includes('rwa parity') && 'thresholds.md' in r.json.checklists, 'skill or checklists missing');
  return `${Object.keys(r.json.checklists).length} checklists`;
});
await check('waivers_audit', async () => {
  const r = await call('waivers_audit', { cwd: streakly, config: 'rewrite-anything.config.json' });
  expect(r.json?.pass === true, 'audit did not pass');
  return `${r.json.rows.length} rows`;
});
await check('parity_api (plan)', async () => {
  const r = await call('parity_api', { config: apiConfig, plan: true });
  expect(r.json?.requests === 2, `plan ${r.text.slice(0, 120)}`);
  return `${r.json.requests} requests`;
});
await check('parity_api (real run, progress)', async () => {
  const r = await call('parity_api', { config: apiConfig, failOn: 'high' }, 'smoke-1');
  expect(!r.isError, r.text.slice(0, 200));
  expect(r.json.verdict === 'fail', `verdict ${r.json.verdict}`);
  expect(r.json.findings.length > 0 && r.json.findings.every((f) => f.fix), 'findings without fix hints');
  expect(progress.some((p) => p.progressToken === 'smoke-1'), 'no progress notification');
  return `${r.json.findings.length} findings, first: ${r.json.findings[0].id}`;
});
await check('report_summary (from that run)', async () => {
  const r = await call('report_summary', {});
  expect(r.json?.kind === 'api' && r.json.findings.length > 0, r.text.slice(0, 160));
  return `${r.json.findings.length} findings, ${r.json.verdict}`;
});
await check('report_summary (committed report)', async () => {
  const r = await call('report_summary', {
    cwd: root,
    report: 'examples/api-realworld/results/gin-vs-express/findings.json',
    limit: 3,
  });
  expect(r.json.findings.length === 3 && r.json.findings[0].severity === 'high', 'not severity ordered');
  return `top: ${r.json.findings[0].id}`;
});
await check('parity_app (error path, no simulator)', async () => {
  const r = await call('parity_app', { screens: ['home'], config: 'missing.config.json' });
  expect(!r.isError && r.json.results[0].status === 'error' && r.json.verdict === 'fail', r.text.slice(0, 200));
  return 'reports a clean error';
});
await check('resources', async () => {
  const list = (await request('resources/list', {})).result.resources.map((r) => r.uri).sort();
  expect(JSON.stringify(list) === JSON.stringify(['rwa://packs', 'rwa://report/latest']), list.join(','));
  const packs = await request('resources/read', { uri: 'rwa://packs' });
  expect(JSON.parse(packs.result.contents[0].text).packs.length > 0, 'empty catalog');
  return list.join(', ');
});
await check('stdout carries protocol messages only', async () => {
  expect(nonProtocolLines === 0, `${nonProtocolLines} stray line(s) on stdout`);
});

child.stdin.end();
await oldApp.close();
await newApp.close();
fs.rmSync(work, { recursive: true, force: true });

const w = Math.max(...results.map((r) => r.name.length));
for (const r of results)
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(w)}  ${String(r.ms).padStart(5)} ms  ${r.note}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nsmoke:mcp ok (${results.length} checks)`);
process.exit(failed ? 1 : 0);
