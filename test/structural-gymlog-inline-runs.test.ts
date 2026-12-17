import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { compareTrees } from '../src/modes/app/structural/compare.js';
import type { ElementTree } from '../src/modes/app/structural/types.js';

/**
 * The fifth sample (gymlog), re-read: web recaptured with the inline-run driver, Android trees as recorded in the verdict run.
 * The verdict run failed three states on texts. With the text structure and ownership fixes every text matches; what is left
 * is port geometry (the pack rules stack.03 and text.04). Report only: this is not an independent run.
 */
const proof = path.resolve(import.meta.dirname, '../../packs/react-web-to-expo/proof/gymlog');
// the re-capture lives outside the pack (5 MB cap); the verdict run's Android trees stay in it
const recaptured = path.resolve(import.meta.dirname, '../../examples/expo-trust/gymlog');
const load = (rel: string, state: string): ElementTree =>
  JSON.parse(
    fs.readFileSync(
      path.join(rel.startsWith('rerun-inline-runs') ? recaptured : proof, rel, `${state}.tree.json`),
      'utf8',
    ),
  );
const STATES = ['home', 'workouts', 'workout-detail', 'records', 'lessons'];
const TEXT_KINDS = ['missing', 'text', 'color', 'relation', 'order', 'span'];

describe('gymlog: texts of the recorded port match the web with inline runs', () => {
  for (const s of STATES)
    it(`${s}: every web text is found, no text, colour, order or relation finding`, () => {
      const r = compareTrees(load('rerun-inline-runs/web-a', s), load('run/and-a', s));
      assert.equal(r.coverage, 1, `${s}: ${JSON.stringify(r.findings.filter((f) => f.kind === 'missing'))}`);
      const bad = r.findings.filter((f) => TEXT_KINDS.includes(f.kind));
      assert.deepEqual(bad, [], `${s}: ${bad.map((f) => f.message).join(' | ')}`);
    });

  it('home and records pass; the rest fail only on geometry the port has to fix', () => {
    const verdicts = Object.fromEntries(
      STATES.map((s) => [s, compareTrees(load('rerun-inline-runs/web-a', s), load('run/and-a', s))]),
    );
    assert.equal(verdicts.home.verdict, 'pass');
    assert.equal(verdicts.records.verdict, 'pass');
    for (const s of ['workouts', 'workout-detail', 'lessons']) {
      assert.equal(verdicts[s].verdict, 'fail');
      for (const f of verdicts[s].findings)
        assert.ok(['position', 'size', 'extra'].includes(f.kind), `${s}: ${f.kind}`);
    }
  });

  it('web twice: the same texts and frames', () => {
    for (const s of STATES) {
      const r = compareTrees(load('rerun-inline-runs/web-a', s), load('rerun-inline-runs/web-b', s));
      assert.equal(r.verdict, 'pass', s);
      assert.equal(r.counts.missing + r.counts.extra, 0);
    }
  });
});
