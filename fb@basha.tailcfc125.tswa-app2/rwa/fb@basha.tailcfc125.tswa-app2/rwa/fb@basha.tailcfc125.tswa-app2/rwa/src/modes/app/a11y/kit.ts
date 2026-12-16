import fs from 'node:fs';
import path from 'node:path';

import { readPng } from '../../../core/util/png.js';
import type { Case, ComparatorKit, KitInput } from '../comparators/kit.js';
import { clonePng, mapBox } from '../selftest/pixels.js';
import { uiautomatorToTree } from '../structural/adapters/uiautomator.js';
import type { ElementTree, TreeItem } from '../structural/types.js';
import { type A11yInput, a11yComparator } from './compare.js';
import { contrastRatio, sampleColors } from './contrast.js';
import { maestroToTree } from './extract.js';

/**
 * The a11y comparator kit: recorded inputs, planted defects and benign probes. Inputs:
 *  - every screen of an iOS trust fixture (examples/streakly-swiftui/trust: original vs port, Maestro hierarchy + PNG),
 *  - optionally one Android uiautomator dump (original = port: a clean pair that exposes roles and clickable flags).
 * Planted magnitudes are fixed here and never tuned to raise the catch rate.
 */

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

export interface A11yKitSources {
  /** Trust fixture folder (fixture.json + recorded/<screen>/...). */
  trust: string;
  /** Optional uiautomator XML, used as a clean pair with itself. */
  androidDump?: string;
}

export function loadA11yInputs(src: A11yKitSources): KitInput<A11yInput>[] {
  const root = path.resolve(src.trust);
  const meta = readJson(path.join(root, 'fixture.json')) as {
    scale: number;
    statusBarPt: number;
    homeIndicatorPt: number;
  };
  const opts = { statusBarPt: meta.statusBarPt, homeIndicatorPt: meta.homeIndicatorPt, scale: meta.scale };
  const rec = path.join(root, 'recorded');
  const out: KitInput<A11yInput>[] = fs
    .readdirSync(rec)
    .filter((d) => fs.statSync(path.join(rec, d)).isDirectory())
    .sort()
    .map((name) => ({
      id: `ios-${name}`,
      input: {
        ref: maestroToTree(readJson(path.join(rec, name, 'original-hierarchy.json')), opts),
        cand: maestroToTree(readJson(path.join(rec, name, 'native-hierarchy.json')), opts),
        refPng: readPng(path.join(rec, name, 'original.png')),
        candPng: readPng(path.join(rec, name, 'native.png')),
      },
    }));
  if (src.androidDump) {
    const tree = uiautomatorToTree(fs.readFileSync(src.androidDump, 'utf8'), {
      scale: 3,
      screen: { w: 1080, h: 2408 },
      statusBarDp: 24,
      navBarDp: 16,
    });
    out.push({
      id: 'android-sample',
      input: { ref: tree, cand: JSON.parse(JSON.stringify(tree)) as ElementTree },
    });
  }
  return out;
}

const cloneInput = (i: A11yInput): A11yInput => ({
  ref: JSON.parse(JSON.stringify(i.ref)) as ElementTree,
  cand: JSON.parse(JSON.stringify(i.cand)) as ElementTree,
  refPng: i.refPng,
  candPng: i.candPng ? clonePng(i.candPng) : undefined,
});

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
const TEXTY = /[\p{L}]{3}/u;
const mid = <T>(a: T[]): T | undefined => a[Math.floor((a.length - 1) / 2)];

/** Port items that have a same-named item in the original (the elements a defect can be pinned on). */
const matched = (i: A11yInput): TreeItem[] => {
  const names = new Set(i.ref.items.map((r) => norm(r.name || r.text)));
  return i.cand.items.filter(
    (c) =>
      names.has(norm(c.name || c.text)) &&
      c.rect.y + c.rect.h > i.cand.contentTop &&
      c.rect.y < i.cand.contentBottom,
  );
};
const matchedText = (i: A11yInput) => matched(i).filter((c) => TEXTY.test(c.name) && c.name.length < 60);
const refOf = (i: A11yInput, c: TreeItem) =>
  i.ref.items.find((r) => norm(r.name || r.text) === norm(c.name || c.text));
const controls = (i: A11yInput) =>
  matched(i).filter((c) => c.interactive && Math.min(c.rect.w, c.rect.h) >= 48 && !!refOf(i, c)?.interactive);

/** Blends the text of one well-contrasted element `t` of the way toward its background. Null when no element qualifies. */
function fade(i: A11yInput, t: number): string | null {
  if (!i.candPng || !i.refPng) return null;
  const scale = i.cand.viewport.scale;
  for (const e of matchedText(i)) {
    if (e.rect.h < 10 || e.rect.h > 60) continue;
    const s = sampleColors(i.candPng, e.rect, scale);
    const r = refOf(i, e);
    const rs = r ? sampleColors(i.refPng, r.rect, i.ref.viewport.scale) : null;
    if (!s || !rs || contrastRatio(rs.fg, rs.bg) < 7 || contrastRatio(s.fg, s.bg) < 7) continue;
    const b = {
      x0: Math.max(0, Math.floor(e.rect.x * scale)),
      y0: Math.max(0, Math.floor(e.rect.y * scale)),
      x1: Math.min(i.candPng.width, Math.ceil((e.rect.x + e.rect.w) * scale)),
      y1: Math.min(i.candPng.height, Math.ceil((e.rect.y + e.rect.h) * scale)),
    };
    mapBox(i.candPng, b, (c) => {
      const d = Math.max(Math.abs(c[0] - s.bg[0]), Math.abs(c[1] - s.bg[1]), Math.abs(c[2] - s.bg[2]));
      if (d < 12) return c;
      return [0, 1, 2].map((k) => Math.round(c[k] + (s.bg[k] - c[k]) * t)) as [number, number, number];
    });
    return `text "${e.name.slice(0, 24)}"`;
  }
  return null;
}

const planted: Case<A11yInput>[] = [
  {
    id: 'label-dropped',
    title: 'Accessible label missing (pixels identical)',
    magnitude: 'one named element removed from the port tree',
    apply(i) {
      const e = mid(matchedText(i));
      if (!e) return null;
      i.cand.items.splice(i.cand.items.indexOf(e), 1);
      return `label "${e.name.slice(0, 24)}"`;
    },
  },
  {
    id: 'label-wrong',
    title: 'Accessible label says something else',
    magnitude: 'one label replaced by "Item"',
    apply(i) {
      const e = mid(matchedText(i));
      if (!e) return null;
      const before = e.name;
      e.name = 'Item';
      return `label "${before.slice(0, 24)}"`;
    },
  },
  {
    id: 'label-cleared-control',
    title: 'Interactive control without a name',
    magnitude: 'the name of one control emptied',
    apply(i) {
      const e = mid(controls(i));
      if (!e) return null;
      const before = e.name;
      e.name = '';
      e.text = '';
      return `control "${before.slice(0, 24)}"`;
    },
  },
  {
    id: 'hint-dropped',
    title: 'Accessibility hint missing',
    magnitude: 'one hint removed from the port tree',
    apply(i) {
      const e = i.cand.items.find((c) => c.hint && refOf(i, c)?.hint);
      if (!e) return null;
      const before = e.name;
      e.hint = undefined;
      return `hint of "${before.slice(0, 24)}"`;
    },
  },
  {
    id: 'state-dropped',
    title: 'Selected / checked / disabled state not exposed',
    magnitude: 'one state flag cleared in the port tree',
    apply(i) {
      const e = i.cand.items.find((c) => (c.selected || c.checked || c.disabled) && refOf(i, c));
      if (!e) return null;
      e.selected = undefined;
      e.checked = undefined;
      e.disabled = undefined;
      return `state of "${e.name.slice(0, 24)}"`;
    },
  },
  {
    id: 'order-swapped',
    title: 'Two elements listed in the wrong order',
    magnitude: 'two named elements swapped in tree order',
    apply(i) {
      const m = matchedText(i).filter((c) => c.depth === (matchedText(i)[0]?.depth ?? 0));
      if (m.length < 2) return null;
      const a = m[Math.floor(m.length / 2) - 1] ?? m[0];
      const b = m[Math.floor(m.length / 2)];
      if (!a || !b || norm(a.name) === norm(b.name)) return null;
      const ia = i.cand.items.indexOf(a);
      const ib = i.cand.items.indexOf(b);
      [i.cand.items[ia], i.cand.items[ib]] = [b, a];
      return `"${a.name.slice(0, 20)}" and "${b.name.slice(0, 20)}"`;
    },
  },
  {
    id: 'hit-target-shrunk',
    title: 'Tap target smaller than the minimum',
    magnitude: 'one control resized to 30 x 30',
    note: 'Needs a tree that says which elements are interactive (Android, web). The Maestro iOS hierarchy does not.',
    apply(i) {
      const e = mid(controls(i));
      if (!e) return null;
      e.rect = { x: e.rect.x, y: e.rect.y, w: 30, h: 30 };
      return `control "${e.name.slice(0, 24)}" to 30 x 30`;
    },
  },
  {
    id: 'role-flattened',
    title: 'Button exposed as plain text',
    magnitude: 'one control role changed to text',
    note: 'Needs a tree with roles (Android, web). The Maestro iOS hierarchy has none.',
    apply(i) {
      if (i.cand.capabilities?.roles === false) return null;
      const e = mid(controls(i));
      if (!e) return null;
      e.role = 'text';
      e.interactive = false;
      return `control "${e.name.slice(0, 24)}"`;
    },
  },
  {
    id: 'contrast-faded',
    title: 'Text faded toward the background',
    magnitude:
      'one text box blended 65 % toward its background colour (needs an original contrast of 7:1 or more)',
    apply: (i) => fade(i, 0.65),
  },
  {
    id: 'hit-target-just-small',
    title: 'Tap target a little under the minimum',
    magnitude: 'one control resized to 44 x 44 (the Android minimum is 48)',
    note: 'Needs a tree that says which elements are interactive (Android, web).',
    apply(i) {
      if (!i.cand.source.startsWith('android')) return null;
      const e = mid(controls(i));
      if (!e) return null;
      e.rect = { x: e.rect.x, y: e.rect.y, w: 44, h: 44 };
      return `control "${e.name.slice(0, 24)}" to 44 x 44`;
    },
  },
  {
    id: 'hint-reworded',
    title: 'Accessibility hint reworded',
    magnitude: 'one hint changed to different words',
    sensitivity: true,
    note: 'Reported as a warning, never a failure: a reworded hint can be intended. Counted in neither rate.',
    apply(i) {
      const e = i.cand.items.find((c) => c.hint && refOf(i, c)?.hint);
      if (!e) return null;
      e.hint = 'Opens something';
      return `hint of "${e.name.slice(0, 24)}"`;
    },
  },
];

const benign: Case<A11yInput>[] = [
  {
    id: 'benign-case-and-spacing',
    title: 'Same label, different case and spacing',
    magnitude: 'one label upper-cased with a doubled space',
    apply(i) {
      const e = mid(matchedText(i));
      if (!e) return null;
      e.name = e.name.toUpperCase().replace(' ', '  ');
      return `label "${e.name.slice(0, 24)}"`;
    },
  },
  {
    id: 'benign-extra-nodes',
    title: 'Port tree has more nodes than the original',
    magnitude: 'two extra named elements in the port',
    note: 'A SwiftUI or Compose tree legitimately lists more nodes than the React Native one (Streakly: 20 against 14 on Settings).',
    apply(i) {
      const e = i.cand.items[0];
      if (!e) return null;
      i.cand.items.push(
        { ...e, id: 'x1', name: 'Decorative glyph', text: '' },
        { ...e, id: 'x2', name: 'Spacer', text: '' },
      );
      return 'two extra elements';
    },
  },
  {
    id: 'benign-subpixel-rects',
    title: 'Every box moved 1 pt',
    magnitude: '1 pt shift of every element in the port tree',
    apply(i) {
      for (const e of i.cand.items) e.rect = { ...e.rect, x: e.rect.x + 1, y: e.rect.y + 1 };
      return 'all rects +1 pt';
    },
  },
  {
    id: 'benign-zero-width',
    title: 'Invisible characters in a label',
    magnitude: 'a zero-width space inside one label',
    apply(i) {
      const e = mid(matchedText(i));
      if (!e) return null;
      e.name = `${e.name.slice(0, 2)}​${e.name.slice(2)}`;
      return `label "${e.name.slice(0, 24)}"`;
    },
  },
  {
    id: 'benign-contrast-above-aa',
    title: 'Text slightly lighter but still above WCAG AA',
    magnitude: 'one text box blended 20 % toward its background colour',
    note: 'A black text on white stays far above 4.5:1; a port that lightens text a little has not broken accessibility.',
    apply: (i) => fade(i, 0.2),
  },
  {
    id: 'benign-inherited-small-target',
    title: 'Small tap target that the original has too',
    magnitude: 'one control 30 x 30 in both the original and the port',
    note: "A faithful port must not be failed for the original's own flaw; it is reported as an inherited warning.",
    apply(i) {
      const e = mid(controls(i));
      if (!e) return null;
      const r = refOf(i, e);
      if (!r) return null;
      e.rect = { x: e.rect.x, y: e.rect.y, w: 30, h: 30 };
      r.rect = { x: r.rect.x, y: r.rect.y, w: 30, h: 30 };
      return `control "${e.name.slice(0, 24)}" 30 x 30 in both`;
    },
  },
  {
    id: 'benign-dither',
    title: 'Colour dither of +-2 levels on the port screenshot',
    magnitude: 'deterministic noise of at most 2 levels per channel',
    apply(i) {
      if (!i.candPng) return null;
      let s = 7;
      const r = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
      mapBox(
        i.candPng,
        { x0: 0, y0: 0, x1: i.candPng.width, y1: i.candPng.height },
        (c) =>
          c.map((v) => Math.max(0, Math.min(255, v + Math.round((r() - 0.5) * 4)))) as [
            number,
            number,
            number,
          ],
      );
      return 'dither';
    },
  },
];

export function a11yKit(inputs: KitInput<A11yInput>[]): ComparatorKit<A11yInput> {
  return {
    comparator: a11yComparator(),
    clean: inputs,
    planted,
    benign,
    clone: cloneInput,
    limits: [
      'Recorded inputs: five Streakly screens on an iPhone 16 simulator (Maestro hierarchy plus screenshots) and one Android uiautomator dump used as a clean pair with itself. One app, light mode, first viewport only.',
      'The Maestro iOS hierarchy has no roles, traits or clickable flags, so role, heading and hit-target defects can only be planted and caught on the Android input. The iOS inputs measure labels, hints, states, tree order and contrast.',
      'Tree order is the order the platform lists nodes. It is not VoiceOver or TalkBack focus order, which apply their own rules; the comparator only checks that port and original agree.',
      'Contrast is measured from screenshot pixels (background = most common colour in the box, text = most common far colour), so it is an estimate for text drawn over flat colour; boxes over images or gradients are skipped.',
      'Planted edits are applied to recorded trees and pixels; they never exercise live accessibility-tree capture. Magnitudes are fixed in src/modes/app/a11y/kit.ts and never tuned to raise the catch rate.',
    ],
  };
}
