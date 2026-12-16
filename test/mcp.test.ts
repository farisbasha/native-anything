import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { createServer } from '../src/mcp/index.js';
import { type Msg, memoryPair, SUPPORTED_PROTOCOLS } from '../src/mcp/protocol.js';
import { summarizeRuns } from '../src/mcp/summary.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fakeCli = path.join(repo, 'test/fixtures/mcp/fake-cli.mjs');

/** A client on the in-memory transport: request/response plus a log of notifications. */
function connect(cwd = repo) {
  const { client, server } = memoryPair();
  createServer(server, 'test', cwd);
  let nextId = 1;
  const waiting = new Map<number, (m: Msg) => void>();
  const notes: Msg[] = [];
  client.onMessage((m) => {
    if (m.id !== undefined && waiting.has(m.id as number)) waiting.get(m.id as number)?.(m);
    else notes.push(m);
  });
  const request = (method: string, params?: unknown, id = nextId++) =>
    new Promise<Msg>((resolve) => {
      waiting.set(id, resolve);
      client.send({ jsonrpc: '2.0', id, method, params });
    });
  const call = async (name: string, args: Record<string, unknown> = {}, meta?: unknown) => {
    const r = await request('tools/call', { name, arguments: args, _meta: meta });
    return r.result;
  };
  return { client, request, call, notes, send: (m: Msg) => client.send(m), close: () => client.close() };
}

const payload = (r: any) => JSON.parse(r.content[0].text);

describe('mcp server', () => {
  const saved = process.env.RWA_MCP_CLI;
  afterEach(() => {
    if (saved === undefined) delete process.env.RWA_MCP_CLI;
    else process.env.RWA_MCP_CLI = saved;
  });

  it('initializes, negotiates the protocol version and lists the twelve tools', async () => {
    const c = connect();
    const init = await c.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 't', version: '1' },
    });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal(init.result.serverInfo.name, 'rewrite-anything');
    const old = await c.request('initialize', { protocolVersion: '1999-01-01' });
    assert.equal(old.result.protocolVersion, SUPPORTED_PROTOCOLS[0]);
    const tools = (await c.request('tools/list')).result.tools.map((t: any) => t.name).sort();
    assert.deepEqual(tools, [
      'assess',
      'detect',
      'init_auto',
      'inventory',
      'pack_list',
      'pack_show',
      'parity_api',
      'parity_app',
      'plan',
      'playbook',
      'report_summary',
      'waivers_audit',
    ]);
    for (const t of (await c.request('tools/list')).result.tools) {
      assert.equal(t.inputSchema.type, 'object');
      assert.ok(t.description.length > 40, t.name);
    }
    assert.deepEqual((await c.request('ping')).result, {});
  });

  it('answers unknown methods and tools with JSON-RPC errors, bad arguments with isError', async () => {
    const c = connect();
    assert.equal((await c.request('nope')).error.code, -32601);
    assert.equal((await c.request('tools/call', { name: 'nope' })).error.code, -32602);
    const bad = await c.call('pack_show', {});
    assert.equal(bad.isError, true);
    assert.match(bad.content[0].text, /missing required argument "id"/);
    const wrongType = await c.call('report_summary', { limit: 'ten' });
    assert.match(wrongType.content[0].text, /must be integer/);
  });

  it('detect, plan and init_auto (dry run) answer on a fixture; init_auto writes nothing in a dry run', async () => {
    const c = connect();
    const dir = path.join(repo, 'test/fixtures/detect/monorepo-turbo');
    const d = payload(await c.call('detect', { dir }));
    assert.equal(d.schema, 'rewrite-anything/detect@0');
    assert.deepEqual(
      d.stacks.map((s: any) => s.dir),
      ['apps/mobile', 'apps/web', 'apps/api', 'packages/ui'],
    );
    const p = payload(await c.call('plan', { dir, to: 'swiftui' }));
    assert.deepEqual(p.stacks[0].next.slice(0, 2), [`cd ${dir}`, 'rwa init --auto apps/mobile --to swiftui']);
    const before = fs.readdirSync(dir).sort();
    const i = payload(await c.call('init_auto', { dir, stack: 'apps/api', to: 'express', dryRun: true }));
    assert.equal(i.mode, 'api');
    assert.ok(i.actions.some((a: any) => a.file === 'rewrite-anything.config.json' && a.kind === 'created'));
    assert.deepEqual(fs.readdirSync(dir).sort(), before);
    assert.equal((await c.call('detect', { dir: '/nonexistent/xyz' })).isError, true);
    assert.equal((await c.call('init_auto', { dir, stack: 'nope', dryRun: true })).isError, true);
  });

  it('assess and inventory run in process on a fixture', async () => {
    const c = connect();
    const dir = path.join(repo, 'test/fixtures/expo-router-app');
    const a = payload(await c.call('assess', { dir }));
    assert.equal(a.schema, 'rewrite-anything/assess@0');
    assert.ok(a.counts.units > 0);
    const inv = payload(await c.call('inventory', { dir }));
    assert.ok(inv.routes.length > 0);
    assert.ok(Array.isArray(inv.portOrder));
    assert.equal((await c.call('assess', { dir: '/nonexistent/xyz' })).isError, true);
    assert.equal(
      fs.existsSync(path.join(dir, '.nativeany')),
      false,
      'inventory must not write into the project',
    );
  });

  it('pack_list and pack_show return the catalog, the method and the checklists', async () => {
    const c = connect();
    const list = payload(await c.call('pack_list')).packs;
    assert.ok(list.some((p: any) => p.id === 'expo-to-swiftui'));
    assert.equal(
      payload(await c.call('pack_list', { mode: 'api' })).packs.every((p: any) => p.mode === 'api'),
      true,
    );
    const show = payload(await c.call('pack_show', { id: 'expo-to-swiftui' }));
    assert.match(show.skill, /parity/);
    assert.ok(Object.keys(show.mappings).includes('layout-rules.md'));
    assert.ok(Object.keys(show.checklists).includes('thresholds.md'));
    const narrow = payload(await c.call('pack_show', { id: 'expo-to-swiftui', sections: ['checklists'] }));
    assert.equal(narrow.skill, undefined);
    const missing = await c.call('pack_show', { id: 'no-such-pack' });
    assert.equal(missing.isError, true);
    assert.match(missing.content[0].text, /Known:/);
    assert.equal((await c.call('pack_show', { id: '../etc' })).isError, true);
  });

  it('resources: latest report (error JSON when none) and the PACKS catalog', async () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-mcp-'));
    const c = connect(empty);
    const list = (await c.request('resources/list')).result.resources.map((r: any) => r.uri);
    assert.deepEqual(list.filter((u: string) => !u.startsWith('rwa://stacks/')).sort(), [
      'rwa://packs',
      'rwa://report/latest',
    ]);
    assert.ok(list.includes('rwa://stacks/express/DISCOVER.md'));
    const disc = (await c.request('resources/read', { uri: 'rwa://stacks/express/DISCOVER.md' })).result
      .contents[0];
    assert.match(disc.text, /## routes\.01 /);
    const none = JSON.parse(
      (await c.request('resources/read', { uri: 'rwa://report/latest' })).result.contents[0].text,
    );
    assert.match(none.error, /no report found/);
    const packs = JSON.parse(
      (await c.request('resources/read', { uri: 'rwa://packs' })).result.contents[0].text,
    );
    assert.ok(packs.packs.length >= 1);
    assert.equal((await c.request('resources/read', { uri: 'rwa://nope' })).error.code, -32002);
    const pb = await c.request('tools/call', {
      name: 'playbook',
      arguments: { stack: 'express', part: 'leaving' },
    });
    assert.match(pb.result.content[0].text, /# Express: leaving/);
    const missing = await c.request('tools/call', { name: 'playbook', arguments: { stack: 'cobol' } });
    assert.equal(missing.result.isError, true);
    fs.rmSync(empty, { recursive: true });
  });

  it('report_summary orders findings by severity with fix hints (API findings.json)', async () => {
    const c = connect();
    const r = payload(
      await c.call('report_summary', {
        cwd: repo,
        report: 'examples/api-realworld/results/gin-vs-express/findings.json',
        limit: 5,
      }),
    );
    assert.equal(r.kind, 'api');
    assert.equal(r.verdict, 'fail');
    assert.equal(r.findings.length, 5);
    assert.equal(r.findings[0].severity, 'high');
    assert.ok(r.findings.every((f: any) => f.fix.length > 10));
    assert.ok(r.omitted > 0);
    const sev = r.findings.map((f: any) => f.severity);
    assert.deepEqual(
      sev,
      [...sev].sort(
        (a: string, b: string) => ['high', 'medium', 'low'].indexOf(a) - ['high', 'medium', 'low'].indexOf(b),
      ),
    );
  });

  it('report_summary reads a parity report v0 and the latest app run records', async () => {
    const c = connect();
    const ok = payload(
      await c.call('report_summary', {
        cwd: repo,
        report: 'examples/streakly-swiftui/parity/parity-report.v0.json',
      }),
    );
    assert.equal(ok.verdict, 'pass');
    assert.equal(ok.findings.length, 0);
    const bad = await c.call('report_summary', { cwd: repo, report: 'package.json' });
    assert.equal(bad.isError, true);

    const mk = (status: string, ink: number) =>
      ({
        screen: 's',
        route: '/',
        iteration: 2,
        at: '',
        status,
        reasons: ['ink low'],
        pixel: { inkMatch: ink },
        frames: null,
        offsets: [{ cluster: { x: 1, y: 2, w: 3, h: 4, pixels: 50 }, dx: 0, dy: 2, improvement: 30 }],
        timings: {},
        referenceDay: '',
      }) as any;
    const s = summarizeRuns(
      new Map([
        ['a', mk('close', 97)],
        ['b', mk('fail', 80)],
        ['c', { ...mk('pass', 99), reasons: [] }],
      ]),
      'x',
      10,
    );
    assert.deepEqual(
      s.findings.map((f) => [f.id, f.severity]),
      [
        ['screen:b', 'high'],
        ['screen:a', 'medium'],
      ],
    );
    assert.match(s.findings[0].fix, /dy=2/);
    assert.equal(s.verdict, 'fail');
  });

  it('parity_app sends progress per screen and returns compact results (fake CLI)', async () => {
    process.env.RWA_MCP_CLI = fakeCli;
    const c = connect();
    const r = payload(await c.call('parity_app', { screens: ['home', 'bad'] }, { progressToken: 'p1' }));
    assert.equal(r.total, 2);
    assert.equal(r.pass, 1);
    assert.equal(r.verdict, 'fail');
    assert.deepEqual(
      r.results.map((x: any) => [x.screen, x.status]),
      [
        ['home', 'pass'],
        ['bad', 'fail'],
      ],
    );
    const prog = c.notes.filter((n) => n.method === 'notifications/progress').map((n) => n.params);
    assert.ok(prog.length >= 3);
    assert.ok(prog.every((p: any) => p.progressToken === 'p1'));
    const vals = prog.map((p: any) => p.progress);
    assert.deepEqual(
      vals,
      [...vals].sort((a, b) => a - b),
      'progress never goes backwards',
    );
    assert.ok(prog.some((p: any) => /building/.test(p.message)));
    assert.equal((await c.call('parity_app', {})).isError, true);
  });

  it('parity_api filters noise and cascades and sorts by severity (fake CLI)', async () => {
    process.env.RWA_MCP_CLI = fakeCli;
    const c = connect();
    const r = payload(await c.call('parity_api', { limit: 10 }));
    assert.equal(r.verdict, 'fail');
    assert.deepEqual(
      r.findings.map((f: any) => f.id),
      ['a:b:high', 'a:b:medium'],
    );
  });

  it('cancelling stops the child process and sends no response', async () => {
    process.env.RWA_MCP_CLI = fakeCli;
    const c = connect();
    let responded = false;
    const p = c
      .request('tools/call', { name: 'parity_app', arguments: { screens: ['slow'] } }, 77)
      .then(() => {
        responded = true;
      });
    await new Promise((r) => setTimeout(r, 600));
    c.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 77 } });
    await new Promise((r) => setTimeout(r, 800));
    assert.equal(responded, false);
    // the server is still alive and answers other requests
    assert.deepEqual((await c.request('ping')).result, {});
    void p;
  });

  it('waivers_audit passes the CLI JSON through', async () => {
    process.env.RWA_MCP_CLI = fakeCli;
    const c = connect();
    assert.equal(payload(await c.call('waivers_audit')).pass, true);
  });
});
