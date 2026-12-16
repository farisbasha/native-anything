import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

import { createServer } from '../../src/mcp/index.js';
import { type Msg, matchTemplate, memoryPair } from '../../src/mcp/protocol.js';
import { makeProject, passSetup, recordRun } from './project.js';

const cli = path.resolve(import.meta.dirname, '../../src/cli.js');

function connect(cwd: string) {
  const { client, server } = memoryPair();
  createServer(server, 'test', cwd);
  let id = 1;
  const waiting = new Map<number, (m: Msg) => void>();
  client.onMessage((m) => waiting.get(m.id as number)?.(m));
  const request = (method: string, params?: unknown) =>
    new Promise<Msg>((resolve) => {
      const n = id++;
      waiting.set(n, resolve);
      client.send({ jsonrpc: '2.0', id: n, method, params });
    });
  return { request, close: () => client.close() };
}

describe('MCP mirror of the harness', () => {
  it('next_step gives the same as rwa next --json for the same state', async () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'a', 'fail', '0001', { first_finding: 'F-1: body differs' });
    const c = connect(p.root);
    const r = await c.request('tools/call', { name: 'next_step', arguments: { cwd: p.root } });
    const viaMcp = JSON.parse(r.result.content[0].text);
    const viaCli = JSON.parse(
      spawnSync(process.execPath, [cli, 'next', '--json'], { cwd: p.root, encoding: 'utf8' }).stdout,
    );
    assert.deepEqual(viaMcp, viaCli);
    assert.equal(viaMcp.phase, 'fix');
    const st = await c.request('resources/read', { uri: 'rwa://state' });
    assert.equal(JSON.parse(st.result.contents[0].text).units.a.state, 'failing');
    c.close();
    p.done();
  });

  it('rules and phases as resources; prompts', async () => {
    const p = makeProject();
    passSetup(p.root);
    const c = connect(p.root);
    const k4 = await c.request('resources/read', { uri: 'rwa://rules/K4' });
    assert.match(JSON.parse(k4.result.contents[0].text).text, /waiver propose/);
    const missing = await c.request('resources/read', { uri: 'rwa://rules/nope.99' });
    assert.equal(missing.error.code, -32002);
    const ph = await c.request('resources/read', { uri: 'rwa://phase/fix' });
    assert.ok(JSON.parse(ph.result.contents[0].text).gates.some((g: { id: string }) => g.id === 'G17'));
    const init = await c.request('initialize', { protocolVersion: '2025-06-18' });
    assert.ok(init.result.capabilities.prompts);
    const g = await c.request('prompts/get', { name: 'rwa-start', arguments: { to: 'fastify' } });
    assert.match(g.result.messages[0].content.text, /rwa start --to fastify/);
    const bad = await c.request('prompts/get', { name: 'rwa-port-unit', arguments: {} });
    assert.match(bad.error.message, /unit/);
    c.close();
    p.done();
  });

  it('URI templates take ids with a slash', () => {
    assert.deepEqual(matchTemplate('rwa://rules/{id}', 'rwa://rules/express/run.01'), {
      id: 'express/run.01',
    });
    assert.equal(matchTemplate('rwa://phase/{id}', 'rwa://rules/x'), undefined);
  });
});
