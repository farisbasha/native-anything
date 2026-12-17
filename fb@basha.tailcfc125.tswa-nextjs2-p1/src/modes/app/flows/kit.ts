import type { Case, ComparatorKit, KitInput } from '../comparators/kit.js';
import { loadFixture } from '../selftest/fixture.js';
import { boxOf, clonePng, fill, mapBox, moveBox, prng } from '../selftest/pixels.js';
import { type FlowCompareInput, type FlowSideData, flowComparator } from './compare.js';

/**
 * Conformance kit for the flow comparator.
 *
 * SYNTHETIC inputs, said plainly: no recorded flow run exists yet, so the recorded final-state screens of the Streakly
 * trust fixture (original and port) stand in for the checkpoints of one flow. The kit therefore measures that the
 * comparator turns a wrong checkpoint, a failed step or a missing element into a failing flow and keeps a benign
 * difference passing. It does not measure Maestro or the drivers; those are proven by hosted runs
 * (docs/flows.md, "Evidence").
 */

export function loadFlowInputs(fixtureDir: string): KitInput<FlowCompareInput>[] {
  const fx = loadFixture(fixtureDir);
  const names = fx.screens.map((s) => s.name);
  const side = (pick: 'original' | 'native'): FlowSideData => ({
    ok: true,
    shots: Object.fromEntries(
      fx.screens.map((s) => [
        s.name,
        { png: s[pick], els: pick === 'original' ? s.originalEls : s.nativeEls },
      ]),
    ),
  });
  return [
    {
      id: 'streakly-synthetic-flow',
      input: {
        flow: 'streakly-synthetic',
        checkpoints: names,
        ref: side('original'),
        cand: side('native'),
        ctx: fx.ctx,
      },
    },
  ];
}

const cloneSide = (s: FlowSideData): FlowSideData => ({
  ok: s.ok,
  ...(s.failedAt ? { failedAt: { ...s.failedAt } } : {}),
  shots: Object.fromEntries(
    Object.entries(s.shots).map(([k, v]) => [k, { png: clonePng(v.png), els: v.els.map((e) => ({ ...e })) }]),
  ),
});
const clone = (i: FlowCompareInput): FlowCompareInput => ({
  ...i,
  ref: cloneSide(i.ref),
  cand: cloneSide(i.cand),
});

const pick = (i: FlowCompareInput) => i.checkpoints[Math.floor((i.checkpoints.length - 1) / 2)];

const planted: Case<FlowCompareInput>[] = [
  {
    id: 'wrong-screen',
    title: 'The port shows a different screen at a checkpoint',
    magnitude: 'checkpoint screen and tree replaced by another checkpoint of the port',
    apply(i) {
      const name = pick(i);
      const other = i.checkpoints.find((n) => n !== name);
      if (!name || !other) return null;
      const o = i.cand.shots[other];
      i.cand.shots[name] = { png: clonePng(o.png), els: o.els.map((e) => ({ ...e })) };
      return `${name} shows ${other}`;
    },
  },
  {
    id: 'step-failed',
    title: 'A step fails on the port (button or screen missing)',
    magnitude: 'the port run stops before the middle checkpoint',
    apply(i) {
      const name = pick(i);
      if (!name) return null;
      const at = i.checkpoints.indexOf(name);
      i.cand.ok = false;
      i.cand.failedAt = {
        checkpoint: name,
        firstStep: at + 2,
        log: 'Element not found: Text matching regex: Save',
      };
      for (const n of i.checkpoints.slice(at)) delete i.cand.shots[n];
      return `stops before ${name}`;
    },
  },
  {
    id: 'element-missing',
    title: 'An element of the original is missing at a checkpoint',
    magnitude: 'one labelled element removed from the port tree (pixels identical)',
    apply(i) {
      const name = pick(i);
      const shot = name ? i.cand.shots[name] : undefined;
      const target = shot?.els.find(
        (e) => /[A-Za-z]{3}/.test(e.label) && i.ref.shots[name].els.some((o) => o.label === e.label),
      );
      if (!shot || !target) return null;
      shot.els.splice(shot.els.indexOf(target), 1);
      return `"${target.label.slice(0, 24)}" at ${name}`;
    },
  },
  {
    id: 'element-moved',
    title: 'An element sits 6 pt lower than in the original',
    magnitude: 'one element and its pixels moved 6 pt down',
    apply(i) {
      const name = pick(i);
      const shot = name ? i.cand.shots[name] : undefined;
      const target = shot?.els.find(
        (e) => /[A-Za-z]{3}/.test(e.label) && e.h >= 12 && e.h <= 60 && e.w < 300,
      );
      if (!shot || !target) return null;
      moveBox(shot.png, boxOf(target, i.ctx.scale, shot.png), 0, 6 * i.ctx.scale);
      target.y += 6;
      return `"${target.label.slice(0, 24)}" at ${name}`;
    },
  },
  {
    id: 'modal-left-open',
    title: 'A dialog covers the middle of the screen at a checkpoint',
    magnitude: 'a flat grey box over 40 % of the screen height',
    apply(i) {
      const name = pick(i);
      const shot = name ? i.cand.shots[name] : undefined;
      if (!shot) return null;
      const p = shot.png;
      fill(
        p,
        {
          x0: Math.round(p.width * 0.1),
          y0: Math.round(p.height * 0.3),
          x1: Math.round(p.width * 0.9),
          y1: Math.round(p.height * 0.7),
        },
        [60, 60, 66],
      );
      return `grey box at ${name}`;
    },
  },
];

const benign: Case<FlowCompareInput>[] = [
  {
    id: 'benign-dither',
    title: 'Colour dither of +-2 levels on every port capture',
    magnitude: 'deterministic noise of at most 2 levels per channel',
    sensitivity: true,
    note: 'Known property of the pixel judge the checkpoints reuse: the replica self-test false-alarms on this too (docs/trust/selftest.md, 4 of 5 screens). Reported, counted in neither rate, until the pixel comparator is changed under the judge-change protocol.',
    apply(i) {
      const r = prng(5);
      for (const s of Object.values(i.cand.shots))
        mapBox(
          s.png,
          { x0: 0, y0: 0, x1: s.png.width, y1: s.png.height },
          (c) =>
            c.map((v) => Math.max(0, Math.min(255, v + Math.round((r() - 0.5) * 4)))) as [
              number,
              number,
              number,
            ],
        );
      return 'dither on every checkpoint';
    },
  },
  {
    id: 'benign-status-bar',
    title: 'Clock and battery differ in the status bar',
    magnitude: 'noise inside the masked status bar of every capture',
    apply(i) {
      const r = prng(9);
      for (const s of Object.values(i.cand.shots))
        mapBox(
          s.png,
          { x0: 0, y0: 0, x1: s.png.width, y1: Math.round(i.ctx.statusBarPt * i.ctx.scale) - 3 },
          (c) => (r() < 0.1 ? [255 - c[0], 255 - c[1], 255 - c[2]] : c),
        );
      return 'status bar noise';
    },
  },
  {
    id: 'benign-extra-nodes',
    title: 'The port tree lists more nodes',
    magnitude: 'one extra labelled node per checkpoint',
    note: 'A SwiftUI or Compose tree legitimately has more nodes than the React Native one.',
    apply(i) {
      for (const s of Object.values(i.cand.shots))
        s.els.push({ label: 'Decorative glyph', x: 1, y: 100, w: 10, h: 10 });
      return 'extra node on every checkpoint';
    },
  },
];

export function flowKit(inputs: KitInput<FlowCompareInput>[]): ComparatorKit<FlowCompareInput> {
  return {
    comparator: flowComparator,
    clean: inputs,
    planted,
    benign,
    clone,
    limits: [
      'Synthetic inputs: the five recorded Streakly final-state screens (iPhone 16 simulator, light mode) stand in for the checkpoints of one flow. No recorded flow run exists in the repository yet; the numbers measure the comparison, not Maestro or the platform drivers.',
      'Edits are applied to recorded pixels and trees; a real defect also changes what the flow can do, which only a live run shows (docs/flows.md, "Evidence").',
      'Planted magnitudes are fixed in src/modes/app/flows/kit.ts and are never tuned to raise the catch rate.',
    ],
  };
}
