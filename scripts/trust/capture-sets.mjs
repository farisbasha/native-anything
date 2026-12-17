// Shared reader for docs/trust/capture-sets.json: which committed full-resolution capture pairs back which recorded
// proof report, with the device geometry the judge needs (it is not stored in reports or result.json).
// Used by scripts/trust/check-captures.mjs (reproduction check) and scripts/trust/aa-rejudge.mjs (edge-band research).
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_THRESHOLDS } from '../../dist/src/core/scoring.js';
import { comparePngs } from '../../dist/src/modes/app/comparators/pixel.js';
import { readPng } from '../../dist/src/core/util/png.js';

export const defaultRoot = path.resolve(import.meta.dirname, '../..');

export function loadManifest(root = defaultRoot, file = path.join(root, 'docs/trust/capture-sets.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export const readJson = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

/** Recorded pixel metrics per screen id, from the set's proof report. */
export function recordedResults(root, set) {
  const report = readJson(root, set.report);
  return { report, byId: new Map((report.results ?? []).map((r) => [r.id, r])) };
}

export const capturePath = (root, set, screen, which) =>
  path.join(root, set.captures[which].replaceAll('{screen}', screen));

/** Screens of the set that have committed captures (every report result that is not listed under `uncovered`). */
export function coveredScreens(root, set) {
  const { byId } = recordedResults(root, set);
  return [...byId.keys()].filter((id) => !(set.uncovered ?? {})[id]);
}

/** Re-judge one screen pair of a set with the current judge, using the set's stored geometry only. */
export function rejudge(root, set, screen, { band = 0, flats } = {}) {
  const g = set.geometry;
  const a = readPng(capturePath(root, set, screen, 'original'));
  const b = readPng(capturePath(root, set, screen, 'native'));
  const fl = flats ?? set.flats ?? recordedResults(root, set).report.comparator?.flats;
  const { result } = comparePngs(a, b, {
    scale: g.scale,
    topMaskPt: g.topPt,
    bottomMaskPt: g.bottomPt,
    flats: fl,
    ...(band ? { edgeBandPx: band } : {}),
  });
  return result;
}

export const pixelPass = (r, t = DEFAULT_THRESHOLDS) =>
  !r.flatsMismatch &&
  r.inkMatch >= t.inkMatch && r.largestClusterPx <= t.maxClusterPx && (r.surfaceClusterPx ?? 0) <= t.maxClusterPx;
