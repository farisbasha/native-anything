import fs from 'node:fs';
import path from 'node:path';

import type { PNG } from 'pngjs';

import { DEFAULT_THRESHOLDS, type Thresholds } from '../../../core/scoring.js';
import { readPng } from '../../../core/util/png.js';
import { compareFrames, type Element, extractElements } from '../comparators/frames.js';
import { comparePngs } from '../comparators/pixel.js';
import { judgePair, type PairContext } from './judge.js';

/**
 * A fixture is a folder of RECORDED captures (no simulator needed):
 *   fixture.json                      { scale, statusBarPt, homeIndicatorPt, flats, thresholds?, source }
 *   recorded/<screen>/{original.png, native.png, original-hierarchy.json, native-hierarchy.json, result.json}
 *   defects/<name>/{native.png, [native-hierarchy.json], result.json}   real earlier defective ports
 */
export interface FixtureMeta {
  scale: number;
  statusBarPt: number;
  homeIndicatorPt: number;
  flats: string[];
  thresholds?: Partial<Thresholds>;
  source: string;
}

export interface RecordedScreen {
  name: string;
  original: PNG;
  native: PNG;
  originalEls: Element[];
  nativeEls: Element[];
  /** The verdict the live run recorded, for the reproduction check. */
  recorded: { status: string; inkMatch: number; largestClusterPx: number } | null;
}

export interface RecordedDefect {
  name: string;
  screen: string;
  native: PNG;
  nativeEls: Element[] | null;
  recordedStatus: string;
}

export interface Fixture {
  dir: string;
  meta: FixtureMeta;
  ctx: PairContext;
  screens: RecordedScreen[];
  defects: RecordedDefect[];
}

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const dirs = (d: string) =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter((x) => fs.statSync(path.join(d, x)).isDirectory())
        .sort()
    : [];

/**
 * `placeholders`: keep the elements named by an empty field's placeholder (iOS `hintText`). Off for the gating self-test,
 * whose mutation targets predate them; on for the reported-only placeholder line (docs/trust/selftest-placeholders.md).
 */
export function loadFixture(dir: string, opts: { placeholders?: boolean } = {}): Fixture {
  const root = path.resolve(dir);
  const noPlaceholders = (els: Element[]) => (opts.placeholders ? els : els.filter((e) => !e.placeholder));
  const meta = readJson(path.join(root, 'fixture.json')) as FixtureMeta;
  const ctx: PairContext = {
    scale: meta.scale,
    statusBarPt: meta.statusBarPt,
    homeIndicatorPt: meta.homeIndicatorPt,
    flats: meta.flats,
    thresholds: { ...DEFAULT_THRESHOLDS, ...(meta.thresholds ?? {}) },
  };
  const filter = (img: PNG, ignore?: string[]) => ({
    topPt: meta.statusBarPt,
    bottomPt: img.height / meta.scale - meta.homeIndicatorPt,
    ignore,
  });
  const screens = dirs(path.join(root, 'recorded')).map((name): RecordedScreen => {
    const d = path.join(root, 'recorded', name);
    const original = readPng(path.join(d, 'original.png'));
    const native = readPng(path.join(d, 'native.png'));
    const rec = fs.existsSync(path.join(d, 'result.json')) ? readJson(path.join(d, 'result.json')) : null;
    return {
      name,
      original,
      native,
      // placeholders of empty fields are left out: the planted mutations pick their targets from these lists, and a field
      // named by its placeholder would move every target and so the committed catch rate (the fixture predates them)
      originalEls: noPlaceholders(
        extractElements(readJson(path.join(d, 'original-hierarchy.json')), filter(original)),
      ),
      nativeEls: noPlaceholders(
        extractElements(readJson(path.join(d, 'native-hierarchy.json')), filter(native)),
      ),
      recorded: rec
        ? {
            status: rec.status,
            inkMatch: rec.pixel.inkMatch,
            largestClusterPx: rec.pixel.largestClusterPx,
          }
        : null,
    };
  });
  const defects = dirs(path.join(root, 'defects')).map((name): RecordedDefect => {
    const d = path.join(root, 'defects', name);
    const native = readPng(path.join(d, 'native.png'));
    const rec = readJson(path.join(d, 'result.json'));
    const hier = path.join(d, 'native-hierarchy.json');
    return {
      name,
      screen: rec.screen,
      native,
      nativeEls: fs.existsSync(hier) ? noPlaceholders(extractElements(readJson(hier), filter(native))) : null,
      recordedStatus: rec.status,
    };
  });
  return { dir: root, meta, ctx, screens, defects };
}

/** Re-judges every recorded pair: the numbers must equal what the live run recorded. */
export function reproduceRecorded(fx: Fixture): {
  screen: string;
  recorded: string;
  now: string;
  inkMatch: number;
  recordedInk: number | null;
  ok: boolean;
}[] {
  return fx.screens.map((s) => {
    const e = judgePair(s.original, s.native, s.originalEls, s.nativeEls, fx.ctx);
    return {
      screen: s.name,
      recorded: s.recorded?.status ?? 'unknown',
      now: e.status,
      inkMatch: e.inkMatch,
      recordedInk: s.recorded?.inkMatch ?? null,
      ok: s.recorded ? s.recorded.status === e.status && s.recorded.inkMatch === e.inkMatch : false,
    };
  });
}

export { compareFrames, comparePngs };
