import type { PNG } from 'pngjs';

import type { Element } from '../comparators/frames.js';
import {
  type Box,
  boxOf,
  fill,
  grab,
  inkCount,
  mapBox,
  moveBand,
  moveBox,
  prng,
  put,
  type Rgb,
  rgbAtPx,
  ringBg,
  screenBg,
} from './pixels.js';

/**
 * Planted defects. Each one is a small, deterministic, image-space edit of a RECORDED native capture
 * (pixels and element tree together where a real defect would change both). Magnitudes are fixed
 * here and must never be tuned to make the judge catch more: that would make the trust card lie.
 *
 * Limit: these are approximations of source-level mistakes (a real 3 pt padding error also
 * re-flows text anti-aliasing). Source-level mutants need the simulator; see docs/trust.md.
 */

export interface Work {
  png: PNG;
  els: Element[];
  /** Elements of the ORIGINAL capture (to pick targets that are real, matched elements). */
  orig: Element[];
  scale: number;
  /** Screen size in px and pt. */
  wPx: number;
  hPx: number;
  wPt: number;
  hPt: number;
  topPx: number;
  bottomPx: number;
  statusBarPt: number;
  homeIndicatorPt: number;
}

export type Category = 'layout' | 'colour' | 'content' | 'shape' | 'structure' | 'a11y' | 'benign';

export interface Mutation {
  id: string;
  title: string;
  category: Category;
  /** The planted magnitude, in plain words. */
  magnitude: string;
  /** true = the judge should NOT fail it (a false-alarm probe on a clean pair). */
  benign?: boolean;
  /** Reported but counted in neither rate: the expected verdict is a judgement call. */
  sensitivity?: boolean;
  /** Honest note on why a miss is expected or by design. */
  note?: string;
  /** Edits `w` in place and returns what was done, or null when this screen has no suitable target. */
  apply(w: Work): string | null;
}

// ---------- selectors (deterministic) ----------

const reading = (a: Element[]) => [...a].sort((p, q) => p.y - q.y || p.x - q.x);
const mid = <T>(a: T[]): T | undefined => a[Math.floor((a.length - 1) / 2)];
const box = (w: Work, e: Element): Box => boxOf(e, w.scale, w.png);
const hasInk = (w: Work, e: Element, min = 40) => inkCount(w.png, box(w, e)) >= min;

const textEls = (w: Work) =>
  reading(
    w.els.filter(
      (e) =>
        /[A-Za-z]{3}/.test(e.label) &&
        e.h >= 12 &&
        e.h <= 60 &&
        e.w >= 24 &&
        e.w < 0.85 * w.wPt &&
        hasInk(w, e),
    ),
  );
const rowEls = (w: Work) =>
  reading(w.els.filter((e) => e.w >= 0.7 * w.wPt && e.h >= 36 && e.h <= 160 && hasInk(w, e, 200)));
/** Text elements the original also has (same label, within 2 pt): removing or renaming a native-only node is no defect. */
const matchedText = (w: Work) =>
  textEls(w).filter((e) =>
    w.orig.some((o) => o.label === e.label && Math.abs(o.x - e.x) <= 2 && Math.abs(o.y - e.y) <= 2),
  );
const iconEls = (w: Work) =>
  reading(
    w.els.filter(
      (e) =>
        e.w >= 16 && e.w <= 60 && Math.abs(e.w - e.h) <= 8 && e.y > w.statusBarPt + 20 && hasInk(w, e, 30),
    ),
  );
const inside = (outer: Element, e: Element) =>
  e.x >= outer.x - 1 &&
  e.y >= outer.y - 1 &&
  e.x + e.w <= outer.x + outer.w + 1 &&
  e.y + e.h <= outer.y + outer.h + 1;
const bgOf = (w: Work, b?: Box): Rgb => (b ? ringBg(w.png, b) : screenBg(w.png));
const diffFrom = (c: Rgb, bg: Rgb) =>
  Math.max(Math.abs(c[0] - bg[0]), Math.abs(c[1] - bg[1]), Math.abs(c[2] - bg[2]));
const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

/** Shifts the tree entries (and only those) of everything whose y is >= `fromY` by `dy` pt. */
const shiftTreeBelow = (w: Work, fromY: number, dy: number, skip?: (e: Element) => boolean) => {
  for (const e of w.els) if (e.y >= fromY && !skip?.(e)) e.y += dy;
};

// ---------- the catalogue ----------

export const MUTATIONS: Mutation[] = [
  {
    id: 'shift-x-3pt',
    title: 'Text 3 pt too far right',
    category: 'layout',
    magnitude: '3 pt (9 px)',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      moveBox(w.png, box(w, e), 9, 0);
      e.x += 3;
      return `"${e.label}" +3 pt x`;
    },
  },
  {
    id: 'shift-y-3pt',
    title: 'Text 3 pt too low',
    category: 'layout',
    magnitude: '3 pt (9 px)',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      moveBox(w.png, box(w, e), 0, 9);
      e.y += 3;
      return `"${e.label}" +3 pt y`;
    },
  },
  {
    id: 'shift-y-1pt',
    title: 'Text 1 pt too low',
    category: 'layout',
    magnitude: '1 pt (3 px)',
    note: 'Below the 2 pt frame tolerance by design: a 1 pt error is inside what the judge accepts.',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      moveBox(w.png, box(w, e), 0, 3);
      e.y += 1;
      return `"${e.label}" +1 pt y`;
    },
  },
  {
    id: 'safe-area-top-4pt',
    title: 'Wrong top safe-area inset (content 4 pt too low)',
    category: 'layout',
    magnitude: '4 pt (12 px) for everything under the status bar',
    apply(w) {
      moveBand(w.png, w.topPx, w.bottomPx, 12, screenBg(w.png));
      for (const e of w.els) e.y += 4;
      return 'all content +4 pt y';
    },
  },
  {
    id: 'safe-area-bottom-8pt',
    title: 'Wrong bottom inset (bottom-anchored content 8 pt too high)',
    category: 'layout',
    magnitude: '8 pt (24 px) for the lowest 120 pt',
    apply(w) {
      const from = w.hPt - w.homeIndicatorPt - 120;
      const els = w.els.filter((e) => e.y >= from);
      if (els.length === 0) return null;
      moveBand(w.png, Math.round(from * w.scale), w.bottomPx, -24, screenBg(w.png));
      for (const e of els) e.y -= 8;
      return `${els.length} element(s) in the lowest 120 pt, -8 pt y`;
    },
  },
  {
    id: 'padding-4pt',
    title: 'Extra 4 pt padding pushes everything below down',
    category: 'layout',
    magnitude: '4 pt (12 px)',
    apply(w) {
      const e = mid(rowEls(w)) ?? mid(textEls(w));
      if (!e) return null;
      const y1 = Math.round((e.y + e.h) * w.scale);
      moveBand(w.png, y1, w.bottomPx, 12, screenBg(w.png));
      shiftTreeBelow(w, e.y + e.h, 4);
      return `4 pt more space under "${e.label.slice(0, 24)}"`;
    },
  },
  {
    id: 'narrower-4pt',
    title: 'Card or field 4 pt too narrow',
    category: 'layout',
    magnitude: '4 pt (12 px) off the right edge',
    apply(w) {
      const e = mid(rowEls(w));
      if (!e) return null;
      const b = box(w, e);
      fill(w.png, { ...b, x0: b.x1 - 12 }, bgOf(w, b));
      e.w -= 4;
      return `"${e.label.slice(0, 24)}" 4 pt narrower`;
    },
  },
  {
    id: 'font-size-115',
    title: 'Text 15 % too large',
    category: 'layout',
    magnitude: 'scale 1.15, anchored top-left',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      const bw = b.x1 - b.x0;
      const bh = b.y1 - b.y0;
      const src = grab(w.png, b);
      const out: Box = {
        x0: b.x0,
        y0: b.y0,
        x1: Math.min(w.wPx, b.x0 + Math.round(bw * 1.15)),
        y1: Math.min(w.hPx, b.y0 + Math.round(bh * 1.15)),
      };
      fill(w.png, out, bg);
      for (let y = out.y0; y < out.y1; y++)
        for (let x = out.x0; x < out.x1; x++) {
          const sx = Math.min(bw - 1, Math.floor((x - out.x0) / 1.15));
          const sy = Math.min(bh - 1, Math.floor((y - out.y0) / 1.15));
          const i = (y * w.wPx + x) * 4;
          src.copy(w.png.data, i, (sy * bw + sx) * 4, (sy * bw + sx) * 4 + 4);
        }
      e.w = Math.round(e.w * 1.15);
      e.h = Math.round(e.h * 1.15);
      return `"${e.label.slice(0, 24)}" scaled 1.15`;
    },
  },
  {
    id: 'text-colour-red',
    title: 'Text colour wrong (red added)',
    category: 'colour',
    magnitude: '+120 on the red channel of ink pixels',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      mapBox(w.png, b, (c) => (diffFrom(c, bg) > 24 ? [clamp(c[0] + 120), c[1], c[2]] : c));
      return `"${e.label.slice(0, 24)}" text colour`;
    },
  },
  {
    id: 'text-colour-subtle',
    title: 'Text colour slightly off (+14 blue)',
    category: 'colour',
    magnitude: '+14 on the blue channel of ink pixels (about #000 to #00000E)',
    note: 'Deliberately subtle: pixelmatch ignores colour deltas under its 0.1 threshold.',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      mapBox(w.png, b, (c) => (diffFrom(c, bg) > 24 ? [c[0], c[1], clamp(c[2] + 14)] : c));
      return `"${e.label.slice(0, 24)}" +14 blue`;
    },
  },
  {
    id: 'opacity-50',
    title: 'Element at 50 % opacity',
    category: 'colour',
    magnitude: 'ink pixels blended 50 % toward the background',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      mapBox(w.png, b, (c) => [
        clamp((c[0] + bg[0]) / 2),
        clamp((c[1] + bg[1]) / 2),
        clamp((c[2] + bg[2]) / 2),
      ]);
      return `"${e.label.slice(0, 24)}" at 50 %`;
    },
  },
  {
    id: 'surface-colour-wrong',
    title: 'Whole background the wrong surface colour',
    category: 'colour',
    magnitude: 'every background pixel 15 levels darker (about #FFFFFF to #F0F0F3)',
    note: 'Flat colours are excluded from the ink score and 15 levels sits under pixelmatch threshold.',
    apply(w) {
      const bg = screenBg(w.png);
      const to: Rgb = [clamp(bg[0] - 15), clamp(bg[1] - 15), clamp(bg[2] - 12)];
      mapBox(w.png, { x0: 0, y0: w.topPx, x1: w.wPx, y1: w.bottomPx }, (c) =>
        c[0] === bg[0] && c[1] === bg[1] && c[2] === bg[2] ? to : c,
      );
      return `background ${bg.join(',')} to ${to.join(',')}`;
    },
  },
  {
    id: 'surface-colour-subtle',
    title: 'Whole background a few levels off',
    category: 'colour',
    magnitude: 'every background pixel 5 levels darker (about #FFFFFF to #FAFAFA)',
    note: 'Invisible to the eye and below the flat-colour tolerance; expected to pass.',
    apply(w) {
      const bg = screenBg(w.png);
      const to: Rgb = [clamp(bg[0] - 5), clamp(bg[1] - 5), clamp(bg[2] - 3)];
      mapBox(w.png, { x0: 0, y0: w.topPx, x1: w.wPx, y1: w.bottomPx }, (c) =>
        c[0] === bg[0] && c[1] === bg[1] && c[2] === bg[2] ? to : c,
      );
      return `background ${bg.join(',')} to ${to.join(',')}`;
    },
  },
  {
    id: 'font-weight-bold',
    title: 'Font weight too heavy',
    category: 'content',
    magnitude: 'strokes thickened by 1 px (0.33 pt) each side',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      const src = grab(w.png, b);
      const bw = b.x1 - b.x0;
      mapBox(w.png, b, (c, x, y) => {
        let best = c;
        for (const dx of [-1, 1]) {
          const sx = x - b.x0 + dx;
          if (sx < 0 || sx >= bw) continue;
          const i = ((y - b.y0) * bw + sx) * 4;
          const n: Rgb = [src[i], src[i + 1], src[i + 2]];
          if (diffFrom(n, bg) > diffFrom(best, bg)) best = n;
        }
        return best;
      });
      return `"${e.label.slice(0, 24)}" 1 px heavier`;
    },
  },
  {
    id: 'text-truncated-visual',
    title: 'Text visually truncated, label unchanged',
    category: 'content',
    magnitude: 'right 45 % of the glyphs erased; accessibility label untouched',
    note: 'Pixels should catch it; the frame check cannot (the label is unchanged).',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const cut = b.x0 + Math.round((b.x1 - b.x0) * 0.55);
      fill(w.png, { ...b, x0: cut }, bgOf(w, b));
      return `"${e.label.slice(0, 24)}" right 45 % erased`;
    },
  },
  {
    id: 'text-truncated-label',
    title: 'Text truncated with an ellipsis (label changes too)',
    category: 'content',
    magnitude: 'right 45 % erased, label cut to 55 % plus an ellipsis',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const cut = b.x0 + Math.round((b.x1 - b.x0) * 0.55);
      fill(w.png, { ...b, x0: cut }, bgOf(w, b));
      const before = e.label;
      e.label = `${before.slice(0, Math.max(1, Math.floor(before.length * 0.55)))}…`;
      e.w = Math.round(e.w * 0.55);
      return `"${before.slice(0, 24)}" truncated`;
    },
  },
  {
    id: 'text-mirrored',
    title: 'Different text of the same size (glyphs mirrored)',
    category: 'content',
    magnitude: 'one text box flipped left to right',
    apply(w) {
      const e = mid(textEls(w));
      if (!e) return null;
      const b = box(w, e);
      const src = grab(w.png, b);
      const bw = b.x1 - b.x0;
      mapBox(w.png, b, (_c, x, y) => {
        const i = ((y - b.y0) * bw + (bw - 1 - (x - b.x0))) * 4;
        return [src[i], src[i + 1], src[i + 2]];
      });
      return `"${e.label.slice(0, 24)}" mirrored`;
    },
  },
  {
    id: 'icon-hidden',
    title: 'Icon missing',
    category: 'structure',
    magnitude: 'one icon or emoji removed (pixels and tree)',
    apply(w) {
      const e = mid(iconEls(w));
      if (!e) return null;
      const b = box(w, e);
      fill(w.png, b, bgOf(w, b));
      w.els.splice(w.els.indexOf(e), 1);
      return `icon "${e.label}" at ${e.x},${e.y}`;
    },
  },
  {
    id: 'row-dropped',
    title: 'A row is missing (no re-flow)',
    category: 'structure',
    magnitude: 'one card or field removed, space left empty',
    apply(w) {
      const e = mid(rowEls(w));
      if (!e) return null;
      fill(w.png, box(w, e), bgOf(w, box(w, e)));
      w.els = w.els.filter((x) => !inside(e, x));
      return `row "${e.label.slice(0, 24)}"`;
    },
  },
  {
    id: 'row-dropped-reflow',
    title: 'A row is missing and the list re-flows',
    category: 'structure',
    magnitude: 'one card or field removed, everything below moves up',
    apply(w) {
      const e = mid(rowEls(w));
      if (!e) return null;
      const b = box(w, e);
      moveBand(w.png, b.y1, w.bottomPx, -(b.y1 - b.y0), screenBg(w.png));
      const removed = w.els.filter((x) => inside(e, x));
      w.els = w.els.filter((x) => !removed.includes(x));
      shiftTreeBelow(w, e.y + e.h, -e.h);
      return `row "${e.label.slice(0, 24)}" removed, list re-flowed`;
    },
  },
  {
    id: 'rows-swapped',
    title: 'Two rows in the wrong order',
    category: 'structure',
    magnitude: 'first two equal-size rows swapped',
    apply(w) {
      const rows = rowEls(w);
      let pair: [Element, Element] | null = null;
      for (let i = 0; i + 1 < rows.length && !pair; i++)
        if (rows[i].h === rows[i + 1].h && rows[i].w === rows[i + 1].w && rows[i].x === rows[i + 1].x)
          pair = [rows[i], rows[i + 1]];
      if (!pair) return null;
      const [a, b] = pair;
      const ba = box(w, a);
      const bb = box(w, b);
      const da = grab(w.png, ba);
      const db = grab(w.png, bb);
      put(w.png, ba, db, 0, bb.y0 - ba.y0);
      put(w.png, bb, da, 0, ba.y0 - bb.y0);
      const dy = b.y - a.y;
      for (const e of w.els) {
        if (inside(a, e)) e.y += dy;
        else if (inside(b, e)) e.y -= dy;
      }
      return `rows "${a.label.slice(0, 16)}" and "${b.label.slice(0, 16)}" swapped`;
    },
  },
  {
    id: 'list-extra-item',
    title: 'One list item too many (off by one)',
    category: 'structure',
    magnitude: 'last row duplicated underneath',
    apply(w) {
      const rows = rowEls(w);
      const last = rows[rows.length - 1];
      if (!last) return null;
      const prev = rows.length > 1 ? rows[rows.length - 2] : null;
      const pitch = prev && prev.h === last.h ? last.y - prev.y : last.h + 8;
      if ((last.y + pitch + last.h + w.homeIndicatorPt) * w.scale > w.hPx) return null;
      const b = box(w, last);
      put(w.png, b, grab(w.png, b), 0, Math.round(pitch * w.scale));
      for (const e of w.els.filter((x) => inside(last, x))) w.els.push({ ...e, y: e.y + pitch });
      return `row "${last.label.slice(0, 24)}" duplicated`;
    },
  },
  {
    id: 'corner-radius-plus-8pt',
    title: 'Corner radius 8 pt larger',
    category: 'shape',
    magnitude: 'one card or field: measured corner radius + 8 pt (24 px)',
    note: 'A thin crescent of pixels per corner: the 3x3 erosion that ignores anti-aliasing slivers also ignores it.',
    apply(w) {
      const e = mid(rowEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      // Existing radius r0 from the first non-background pixel on the top-left diagonal: a corner of
      // radius r is background up to k = r (1 - 1/sqrt 2) px along the diagonal.
      let k = 0;
      while (k < 60 && diffFrom(rgbAtPx(w.png, b.x0 + k, b.y0 + k), bg) <= 12) k++;
      const r0 = k >= 60 ? 0 : k / 0.2929;
      const r = Math.round(r0 + 8 * w.scale);
      const corners: [number, number][] = [
        [b.x0, b.y0],
        [b.x1 - r, b.y0],
        [b.x0, b.y1 - r],
        [b.x1 - r, b.y1 - r],
      ];
      for (const [cx, cy] of corners) {
        const ox = cx === b.x0 ? cx + r : cx;
        const oy = cy === b.y0 ? cy + r : cy;
        mapBox(w.png, { x0: cx, y0: cy, x1: cx + r, y1: cy + r }, (c, x, y) =>
          (x + 0.5 - ox) ** 2 + (y + 0.5 - oy) ** 2 > r * r ? bg : c,
        );
      }
      return `"${e.label.slice(0, 24)}" corners`;
    },
  },
  {
    id: 'border-removed',
    title: 'Hairline border missing',
    category: 'shape',
    magnitude: 'outer 1 pt (3 px) ring of one card or field painted as background',
    note: 'A 1 pt line is thin: erosion removes it from the diff. Expected miss.',
    apply(w) {
      const e = mid(rowEls(w));
      if (!e) return null;
      const b = box(w, e);
      const bg = bgOf(w, b);
      mapBox(w.png, b, (c, x, y) =>
        x < b.x0 + 3 || x >= b.x1 - 3 || y < b.y0 + 3 || y >= b.y1 - 3 ? bg : c,
      );
      return `"${e.label.slice(0, 24)}" border`;
    },
  },
  {
    id: 'a11y-label-dropped',
    title: 'Accessibility label missing (pixels identical)',
    category: 'a11y',
    magnitude: 'one labelled element removed from the tree only',
    apply(w) {
      const e = mid(matchedText(w));
      if (!e) return null;
      w.els.splice(w.els.indexOf(e), 1);
      return `label "${e.label.slice(0, 24)}"`;
    },
  },
  {
    id: 'a11y-label-wrong',
    title: 'Accessibility label wrong (pixels identical)',
    category: 'a11y',
    magnitude: 'one label changed in the tree only',
    apply(w) {
      const e = mid(matchedText(w));
      if (!e) return null;
      const before = e.label;
      e.label = `${before} (x)`;
      return `label "${before.slice(0, 24)}"`;
    },
  },
  {
    id: 'stray-element',
    title: 'Stray extra element in the tree (pixels identical)',
    category: 'a11y',
    magnitude: 'one extra labelled element in the native tree only',
    note: 'By design the judge lists extras but never fails on them: a SwiftUI tree legitimately has more nodes (Streakly: 20 native vs 14 RN on Settings).',
    apply(w) {
      const t = textEls(w)[0];
      if (!t) return null;
      w.els.push({ label: 'Debug overlay', x: t.x, y: t.y + t.h + 2, w: 80, h: 20 });
      return 'extra element "Debug overlay"';
    },
  },
  // ---- benign probes: a good judge must NOT fail these ----
  {
    id: 'benign-dither',
    title: 'Colour dither +-2 on every pixel',
    category: 'benign',
    benign: true,
    magnitude: 'deterministic noise of at most 2 levels per channel',
    apply(w) {
      const r = prng(7);
      mapBox(w.png, { x0: 0, y0: 0, x1: w.wPx, y1: w.hPx }, (c) => [
        clamp(c[0] + Math.round((r() - 0.5) * 4)),
        clamp(c[1] + Math.round((r() - 0.5) * 4)),
        clamp(c[2] + Math.round((r() - 0.5) * 4)),
      ]);
      return 'dither';
    },
  },
  {
    id: 'benign-text-box',
    title: 'SwiftUI glyph box narrower than the RN box',
    category: 'benign',
    benign: true,
    magnitude: 'a text element 10 pt narrower, same origin (the text-box waiver)',
    apply(w) {
      const e = mid(textEls(w).filter((t) => t.w > 40));
      if (!e) return null;
      e.w -= 10;
      return `"${e.label.slice(0, 24)}" 10 pt narrower`;
    },
  },
  {
    id: 'benign-subpixel',
    title: 'Everything 1 px (0.33 pt) to the right',
    category: 'benign',
    benign: true,
    sensitivity: true,
    magnitude: '1 px global shift, below the 2 pt frame tolerance',
    note: 'Not counted: the project itself treats 1/3 pt as a defect (calibrated offsets in examples/streakly-swiftui/MAPPING.md), so whether this is a false alarm is a judgement call. Drafted as a benign probe, moved to a sensitivity probe after the first run (disclosed).',
    apply(w) {
      const b = { x0: 0, y0: w.topPx, x1: w.wPx - 1, y1: w.bottomPx };
      const bg = screenBg(w.png);
      const data = grab(w.png, b);
      fill(w.png, { x0: 0, y0: w.topPx, x1: w.wPx, y1: w.bottomPx }, bg);
      put(w.png, b, data, 1, 0);
      return 'shift 1 px';
    },
  },
  {
    id: 'benign-status-bar',
    title: 'Clock and battery differ in the status bar',
    category: 'benign',
    benign: true,
    magnitude: 'noise inside the masked status bar',
    apply(w) {
      const r = prng(11);
      mapBox(w.png, { x0: 0, y0: 0, x1: w.wPx, y1: Math.round(w.statusBarPt * w.scale) - 3 }, (c) =>
        r() < 0.1 ? [255 - c[0], 255 - c[1], 255 - c[2]] : c,
      );
      return 'status bar noise';
    },
  },
];
