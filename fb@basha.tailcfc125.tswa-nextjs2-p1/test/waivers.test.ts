import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { loadConfig, parseConfig } from '../src/core/config.js';
import { auditWaivers, declaredByConfig, justificationProblem } from '../src/core/waivers/audit.js';
import { BUILTIN_WAIVERS } from '../src/core/waivers/builtin.js';
import { waiversCommand } from '../src/core/waivers/cmd.js';

const repo = path.resolve(import.meta.dirname, '../..');
const example = path.join(repo, 'examples/streakly-swiftui/rewrite-anything.config.json');

const base = () => ({
  original: { bundleId: 'o', scheme: 's' },
  native: { bundleId: 'n', app: 'a.app' },
  screens: [{ name: 'home', route: '/' }],
  flats: 'auto',
});
const GOOD = 'The clock differs on every run and is drawn by iOS, not by the app under test.';

describe('waiver audit', () => {
  it('the Streakly proof passes: builtins, flats and both calibrated offsets are justified and verified', () => {
    const cfg = loadConfig(example);
    const r = auditWaivers(cfg, 'streakly');
    assert.equal(r.pass, true, JSON.stringify(r.rows.filter((x) => x.status !== 'ok')));
    for (const id of ['text-box-rule', 'flats', 'offset-rnswitch', 'offset-emoji'])
      assert.ok(
        r.rows.some((x) => x.id === id),
        id,
      );
    assert.equal(BUILTIN_WAIVERS.filter((b) => justificationProblem(b.justification)).length, 0);
  });

  it('rejects empty, placeholder and too-short justifications', () => {
    assert.match(justificationProblem('') ?? '', /empty/);
    assert.match(justificationProblem('TODO') ?? '', /placeholder/);
    assert.match(justificationProblem('needed') ?? '', /placeholder/);
    assert.match(justificationProblem('because we said so') ?? '', /too short/);
    assert.equal(justificationProblem(GOOD), null);
  });

  it('a mask, ignored label or threshold override without a ledger entry fails', () => {
    const raw = {
      ...base(),
      screens: [{ name: 'home', route: '/', masks: [{ x: 0, y: 0, w: 10, h: 10 }], ignoreLabels: ['Clock'] }],
      thresholds: { inkMatch: 90 },
    };
    const cfg = parseConfig(raw, os.tmpdir());
    assert.deepEqual(
      declaredByConfig(cfg)
        .map((d) => d.id)
        .sort(),
      ['ignore-labels:home', 'mask:home', 'threshold:inkMatch'],
    );
    const r = auditWaivers(cfg, 'x');
    assert.equal(r.pass, false);
    assert.equal(r.rows.filter((x) => x.status === 'fail').length, 3);
  });

  it('the same config passes once every entry carries a real justification, and fails on a placeholder', () => {
    const entries = (j: string) =>
      ['mask:home', 'ignore-labels:home', 'threshold:inkMatch'].map((id) => ({
        id,
        kind: id.split(':')[0],
        scope: 'home',
        what: 'x',
        justification: j,
      }));
    const raw = (j: string) => ({
      ...base(),
      screens: [{ name: 'home', route: '/', masks: [{ x: 0, y: 0, w: 10, h: 10 }], ignoreLabels: ['Clock'] }],
      thresholds: { inkMatch: 90 },
      waivers: entries(j),
    });
    assert.equal(auditWaivers(parseConfig(raw(GOOD), os.tmpdir()), 'x').pass, true);
    assert.equal(auditWaivers(parseConfig(raw('TODO'), os.tmpdir()), 'x').pass, false);
  });

  describe('offsets', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-waiver-'));
    fs.mkdirSync(path.join(tmp, 'Sources'));
    fs.writeFileSync(path.join(tmp, 'Sources/L.swift'), 'view.offset(x: -2, y: -3)\n');
    fs.mkdirSync(path.join(tmp, 'trust/runs'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, 'trust/runs/home-0001.json'),
      JSON.stringify({ status: 'fail', pixel: { inkMatch: 90, largestClusterPx: 500 } }),
    );
    const offset = (over: Record<string, unknown> = {}) => ({
      id: 'offset-x',
      kind: 'offset',
      scope: 'home',
      what: 'x -2 pt, y -3 pt',
      justification: 'Calibrated against the original: the native toggle sat 2 pt right and 3 pt low.',
      source: { file: 'Sources/L.swift', pattern: 'offset(x: -2, y: -3)' },
      evidence: [{ run: 'home/0001', status: 'fail', inkMatch: 90, largestClusterPx: 500 }],
      ...over,
    });
    const audit = (o: Record<string, unknown>) =>
      auditWaivers(parseConfig({ ...base(), waivers: [o] }, tmp), 'x');

    it('a verified offset passes', () => assert.equal(audit(offset()).pass, true));
    it('an offset removed from the source fails', () =>
      assert.equal(
        audit(offset({ source: { file: 'Sources/L.swift', pattern: 'offset(x: -9)' } })).pass,
        false,
      ));
    it('an offset without source or evidence fails', () => {
      assert.equal(audit(offset({ source: undefined })).pass, false);
      assert.equal(audit(offset({ evidence: [] })).pass, false);
    });
    it('evidence that does not match the recorded run fails', () =>
      assert.equal(
        audit(offset({ evidence: [{ run: 'home/0001', inkMatch: 99 }] })).rows.find(
          (r) => r.id === 'offset-x',
        )?.status,
        'fail',
      ));
    it('a stale ledger entry is a warning, and a failure with --strict', () => {
      const stale = { id: 'mask:gone', kind: 'mask', scope: 'home', what: 'x', justification: GOOD };
      const cfg = parseConfig({ ...base(), waivers: [stale] }, tmp);
      const r = auditWaivers(cfg, 'x');
      assert.equal(r.pass, true);
      assert.equal(r.counts.warn, 1);
      assert.equal(auditWaivers(cfg, 'x', { strict: true }).pass, false);
    });

    it('the command exits 0 on a good config and 1 on an unjustified one', () => {
      const write = (name: string, c: unknown) => {
        const f = path.join(tmp, name);
        fs.writeFileSync(f, JSON.stringify(c));
        return f;
      };
      const log = console.log;
      console.log = () => {};
      try {
        assert.equal(
          waiversCommand(['audit'], { config: write('good.json', { ...base(), waivers: [offset()] }) }),
          0,
        );
        assert.equal(
          waiversCommand(['audit'], {
            config: write('bad.json', { ...base(), waivers: [offset({ justification: 'TODO' })] }),
          }),
          1,
        );
      } finally {
        console.log = log;
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    });
  });
});
