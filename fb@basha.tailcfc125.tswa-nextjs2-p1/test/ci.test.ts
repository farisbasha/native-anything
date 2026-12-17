import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { badgeFor, renderBadgeSvg, shieldsEndpoint } from '../src/core/ci/badge.js';
import { commentMarker, failsOn, renderComment, summarize } from '../src/core/ci/summary.js';

const root = path.resolve(import.meta.dirname, '../..');
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const swift = () => load('examples/streakly-swiftui/proof/proof-report.v0.json');
// A failing app report: the Streakly Compose run from before the layout helpers (0 of 5 screens passed).
const compose = () => load('test/fixtures/ci/failing-app-report.v0.json');
const api = () => load('examples/api-realworld/results/gin-vs-express/proof-report.v0.json');
const cli = path.join(root, 'dist/src/cli.js');

test('summary: passing app report', () => {
  const s = summarize(swift());
  assert.equal(s.mode, 'app');
  assert.equal(s.pass, 5);
  assert.equal(s.total, 5);
  assert.equal(s.verdict, 'pass');
  assert.equal(s.issues.length, 0);
  assert.equal(s.headline, '5/5 screens pass');
  for (const f of ['high', 'medium', 'any', 'none'] as const) assert.equal(failsOn(s, f), false);
});

test('summary: failing app report has fix hints, worst first', () => {
  const s = summarize(compose());
  assert.equal(s.pass, 0);
  assert.ok(s.high >= 4);
  assert.equal(s.issues[0].severity, 'high');
  assert.match(s.issues[0].summary, /ink/);
  assert.ok(s.issues[0].hint.length > 0);
  assert.equal(failsOn(s, 'high'), true);
  assert.equal(failsOn(s, 'none'), false);
});

test('summary: api report counts findings by severity', () => {
  const s = summarize(api());
  assert.equal(s.mode, 'api');
  assert.equal(s.pass, 42);
  assert.equal(s.total, 385);
  assert.equal(s.high + s.medium + s.low, s.issues.length);
  assert.ok(s.high > 0);
  assert.equal(failsOn(s, 'high'), true);
});

test('fail-on thresholds differ', () => {
  const r = swift();
  r.results[0].status = 'close';
  r.summary.pass = 4;
  r.summary.close = 1;
  r.summary.verdict = 'fail';
  const s = summarize(r);
  assert.equal(failsOn(s, 'high'), false, 'close is not high');
  assert.equal(failsOn(s, 'medium'), true);
  assert.equal(failsOn(s, 'any'), true);
});

test('comment carries the sticky marker, the table and the worst findings', () => {
  const md = renderComment(summarize(compose()), { tag: 'android', failOn: 'high', boardUrl: 'https://x/y' });
  assert.ok(md.startsWith(commentMarker('android')));
  assert.match(md, /NO MATCH/);
  assert.match(md, /### Proof:/);
  assert.match(md, /Worst findings/);
  assert.match(md, /\*\*fails\*\*/);
  assert.match(md, /https:\/\/x\/y/);
  const ok = renderComment(summarize(swift()));
  assert.match(ok, /PASS/);
  assert.doesNotMatch(ok, /Worst findings/);
});

test('badge text, colour, svg and endpoint json', () => {
  const g = badgeFor(summarize(swift()));
  assert.deepEqual([g.label, g.message], ['proof', '5/5 match ✓']);
  const a = badgeFor(summarize(api()));
  assert.deepEqual([a.label, a.message], ['API check', '42/385 match']);
  const svg = renderBadgeSvg(g);
  assert.match(svg, /^<svg /);
  assert.match(svg, /5\/5 match ✓/);
  assert.deepEqual(shieldsEndpoint(a), {
    schemaVersion: 1,
    label: 'API check',
    message: '42/385 match',
    color: 'red',
  });
  assert.equal(shieldsEndpoint(g).color, 'brightgreen');
});

test('cli: rwa ci check exit codes, comment file; rwa badge writes both files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-ci-'));
  try {
    const rep = path.join(root, 'test/fixtures/ci/failing-app-report.v0.json');
    const out = path.join(dir, 'c.md');
    const bad = spawnSync('node', [cli, 'ci', 'check', rep, '--fail-on', 'high', '--out', out, '--json'], {
      encoding: 'utf8',
    });
    assert.equal(bad.status, 2);
    assert.equal(JSON.parse(bad.stdout).failed, true);
    assert.ok(fs.readFileSync(out, 'utf8').includes('rewrite-anything-proof'));
    const none = spawnSync('node', [cli, 'ci', 'check', rep, '--fail-on', 'none'], { encoding: 'utf8' });
    assert.equal(none.status, 0);
    const invalid = path.join(dir, 'x.json');
    fs.writeFileSync(invalid, '{"schema":"nope"}');
    assert.equal(spawnSync('node', [cli, 'ci', 'check', invalid], { encoding: 'utf8' }).status, 1);
    assert.equal(
      spawnSync('node', [cli, 'ci', 'check', rep, '--fail-on', 'bogus'], { encoding: 'utf8' }).status,
      1,
    );
    const b = spawnSync('node', [cli, 'badge', rep, '--out', dir, '--name', 'x'], { encoding: 'utf8' });
    assert.equal(b.status, 0);
    assert.ok(fs.existsSync(path.join(dir, 'x.svg')) && fs.existsSync(path.join(dir, 'x.json')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
