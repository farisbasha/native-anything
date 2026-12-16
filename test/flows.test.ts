import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { compareFlowDir } from '../src/commands/flows.js';
import { validateParityReport } from '../src/core/schema/validate.js';
import { type FlowDriver, runFlowSide } from '../src/modes/app/flows/run.js';
import { loadFlow, parseFlow, segmentYaml } from '../src/modes/app/flows/spec.js';

const repo = path.resolve(import.meta.dirname, '../..');
const trust = path.join(repo, 'examples/streakly-swiftui/trust');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-flows-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const FLOW = `appId: com.example.orig
name: demo
---
- launchApp
- tapOn: "New habit"
- takeScreenshot: 01-form
- inputText: "Read"
- takeScreenshot: 02-typed
- tapOn: "Save"
`;

describe('flow spec', () => {
  it('splits a Maestro flow at takeScreenshot checkpoints, keeping the commands between them', () => {
    const f = parseFlow(FLOW, 'demo.yaml');
    assert.deepEqual(f.checkpoints, ['01-form', '02-typed']);
    assert.equal(f.id, 'demo');
    assert.equal(f.title, 'demo');
    assert.deepEqual(
      f.segments.map((s) => [s.checkpoint, s.commands.length, s.firstStep]),
      [
        ['01-form', 2, 1],
        ['02-typed', 1, 4],
        [null, 1, 6],
      ],
    );
  });
  it('renders a segment for the app under test (the file stays a plain Maestro flow)', () => {
    const y = segmentYaml('com.example.port', parseFlow(FLOW).segments[0]);
    assert.match(y ?? '', /^appId: "com.example.port"\n---\n- launchApp\n- tapOn: New habit/);
    assert.ok(!(y ?? '').includes('takeScreenshot'));
  });
  it('rejects a flow without checkpoints, a bad name and a duplicate', () => {
    assert.throws(() => parseFlow('appId: a\n---\n- launchApp\n'), /checkpoint/);
    assert.throws(() => parseFlow('appId: a\n---\n- takeScreenshot: "a b"\n'), /may only use/);
    assert.throws(() => parseFlow('appId: a\n---\n- takeScreenshot: x\n- takeScreenshot: x\n'), /duplicate/);
    assert.throws(() => parseFlow('appId: a\n- launchApp\n'), /header/);
  });
  it('the shipped Streakly flows parse and have checkpoints', () => {
    const dir = path.join(repo, 'examples/streakly-swiftui/flows');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml'));
    assert.ok(files.length >= 3);
    for (const f of files) assert.ok(loadFlow(path.join(dir, f)).checkpoints.length >= 3, f);
  });
});

// A fake driver replays recorded Streakly captures, so the whole pipeline (run files, compare, report) is tested
// without a simulator. These are SYNTHETIC flow runs: final-state screens stand in for checkpoints.
const SCREENS = ['edit', 'habit', 'new'];
function replay(
  side: 'original' | 'native',
  o: { failSegment?: number; swap?: [string, string] } = {},
): FlowDriver {
  let seg = 0;
  let cp = 0;
  const hier = (s: string) =>
    JSON.parse(fs.readFileSync(path.join(trust, 'recorded', s, `${side}-hierarchy.json`), 'utf8'));
  return {
    platform: 'ios',
    async runSegment() {
      seg++;
      return o.failSegment === seg
        ? { ok: false, log: 'Element not found: Text matching regex: Save' }
        : { ok: true, log: '' };
    },
    async capture(png, hierFile) {
      let screen = SCREENS[cp++ % SCREENS.length];
      if (o.swap && screen === o.swap[0]) screen = o.swap[1];
      fs.copyFileSync(path.join(trust, 'recorded', screen, `${side}.png`), png);
      fs.writeFileSync(hierFile, JSON.stringify(hier(screen)));
      const { extractElements } = await import('../src/modes/app/comparators/frames.js');
      return { elements: extractElements(hier(screen), { topPt: 62, bottomPt: 852 - 34 }), stable: true };
    },
  };
}
const flow3 = parseFlow(
  'appId: a\n---\n- launchApp\n- takeScreenshot: edit\n- tapOn: x\n- takeScreenshot: habit\n- tapOn: y\n- takeScreenshot: new\n',
  'replay.yaml',
);
const device = { scale: 3, statusBarPt: 62, homeIndicatorPt: 34 };

async function record(
  name: string,
  port: Parameters<typeof replay>[1] = {},
  orig: Parameters<typeof replay>[1] = {},
) {
  const root = path.join(tmp, name);
  await runFlowSide(replay('original', orig), flow3, { appId: 'orig', side: 'original', root, device });
  await runFlowSide(replay('native', port), flow3, { appId: 'port', side: 'native', root, device });
  return root;
}

describe('flows: run files, compare, report', () => {
  it('a faithful port passes every checkpoint: flow parity 1/1, block valid in a parity report', async () => {
    const b = compareFlowDir(await record('ok'));
    assert.equal(b.summary.flowParity, '1/1');
    assert.equal(b.summary.verdict, 'pass');
    assert.equal(b.results[0].checkpoints.length, 3);
    const report = JSON.parse(
      fs.readFileSync(path.join(repo, 'examples/streakly-swiftui/parity/parity-report.v0.json'), 'utf8'),
    );
    report.flows = b;
    assert.deepEqual(validateParityReport(report), []);
  });
  it('writes the capture files a hosted run uploads', async () => {
    const root = await record('files');
    const dir = path.join(root, 'replay', 'native');
    assert.deepEqual(fs.readdirSync(dir).sort(), [
      'edit.elements.json',
      'edit.hierarchy.json',
      'edit.png',
      'habit.elements.json',
      'habit.hierarchy.json',
      'habit.png',
      'new.elements.json',
      'new.hierarchy.json',
      'new.png',
      'run.json',
    ]);
  });
  it('a wrong screen at one checkpoint fails that checkpoint only', async () => {
    const b = compareFlowDir(await record('wrong', { swap: ['habit', 'edit'] }));
    assert.equal(b.summary.verdict, 'fail');
    assert.deepEqual(
      b.results[0].checkpoints.map((c) => c.status === 'pass'),
      [true, false, true],
    );
    assert.equal(b.results[0].findings[0].rule, 'checkpoint-differs');
  });
  it('a step that fails on the port is a parity finding and later checkpoints are not reached', async () => {
    const b = compareFlowDir(await record('portfail', { failSegment: 2 }));
    assert.equal(b.results[0].verdict, 'fail');
    const rules = b.results[0].findings.map((f) => f.rule);
    assert.ok(rules.includes('step-failed'));
    assert.deepEqual(
      b.results[0].checkpoints.map((c) => c.status),
      ['pass', 'not-reached', 'not-reached'],
    );
  });
  it('a step that fails on the original makes the flow invalid, not a port failure', async () => {
    const b = compareFlowDir(await record('origfail', {}, { failSegment: 2 }));
    assert.equal(b.results[0].verdict, 'invalid');
    assert.equal(b.summary.invalid, 1);
    assert.equal(b.results[0].findings[0].rule, 'flow-invalid');
  });
  it('compare needs run folders', () => assert.throws(() => compareFlowDir(tmp), /no <flow>/));
});
