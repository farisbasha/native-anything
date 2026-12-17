import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { judge, missingReason } from '../src/core/scoring.js';
import type { FrameResult, FrameRow, PixelResult } from '../src/core/types.js';

const el = (label: string) => ({ label, x: 0, y: 0, w: 10, h: 10 });
const row = (label: string, status: FrameRow['status']): FrameRow =>
  ({
    label,
    status,
    delta: status === 'missing' ? null : 0,
    rn: el(label),
    native: status === 'missing' ? null : el(label),
  }) as FrameRow;

function frames(missing: string[], extra: string[], ok = ['Add']): FrameResult {
  const rows = [...ok.map((l) => row(l, 'ok')), ...missing.map((l) => row(l, 'missing'))];
  return {
    rnElements: rows.length,
    nativeElements: ok.length + extra.length,
    matched: ok.length,
    missing: missing.length,
    withinPt: ok.length,
    textBox: 0,
    worstDeltaPt: 0,
    rows,
    extra,
  };
}

const pixel = {
  inkMatch: 99.5,
  largestClusterPx: 10,
  surfaceClusterPx: 0,
  clusters: [],
} as unknown as PixelResult;
const t = {
  inkMatch: 98.5,
  maxClusterPx: 150,
  framePt: 2,
  closeInkMatch: 95,
  closeFrameShare: 0.8,
} as Parameters<typeof judge>[2];

describe('missing-element reason', () => {
  it('names the missing label and what the port has instead', () => {
    assert.equal(
      missingReason(frames(['Title'], ['Name'])),
      '1 RN element(s) missing in the native hierarchy: "Title"; the port has "Name"',
    );
  });

  it('names the missing label alone when the port has nothing extra', () => {
    assert.equal(
      missingReason(frames(['Night mode is off'], [])),
      '1 RN element(s) missing in the native hierarchy: "Night mode is off"',
    );
  });

  it('keeps long lists and labels short', () => {
    const r = missingReason(frames(['a', 'b', 'c', 'd', 'e', 'f'], ['x'.repeat(60)]));
    assert.match(
      r,
      /^6 RN element\(s\) missing in the native hierarchy: "a", "b", "c", "d" and 2 more; the port has "x{40}…"$/,
    );
  });

  it('keeps the old line for a record without rows of status missing (older reports)', () => {
    const f = { ...frames([], []), missing: 2 };
    assert.equal(missingReason(f), '2 RN element(s) missing in the native hierarchy');
  });

  it('keeps the old line for a record without rows', () => {
    const f = { missing: 1, extra: ['Name'] } as unknown as FrameResult;
    assert.equal(missingReason(f), '1 RN element(s) missing in the native hierarchy');
  });

  it('changes no verdict: the status is the same with and without names', () => {
    for (const f of [frames(['Title'], ['Name']), frames([], []), frames(['A', 'B'], [])]) {
      const v = judge(pixel, f, t);
      const unnamed = judge(pixel, { ...f, rows: f.rows.map((r) => ({ ...r, label: '' })), extra: [] }, t);
      assert.equal(v.status, unnamed.status);
      assert.equal(v.reasons.length, unnamed.reasons.length);
    }
  });
});
