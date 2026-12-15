import type { PNG } from 'pngjs';

import type { Comparator, ComparatorResult, Finding } from '../comparators/kit.js';
import { roleModel } from '../structural/roles.js';
import type { ElementTree, Rect, TreeItem } from '../structural/types.js';
import { contrastRatio, hexToRgb, type Rgb, sampleColors } from './contrast.js';

/**
 * Accessibility comparator: does the port expose to assistive technology what the original exposes? Compares the
 * accessibility trees of one screen (original = reference, port = candidate) and reports findings with fix hints.
 *
 * Checks (each skipped, with a reason, when either tree cannot observe it):
 *  label-missing / label-changed   a named element of the original has no element with that name in the port
 *  unlabeled-control               an interactive element of the port has no accessible name
 *  role-mismatch / heading-lost    the original exposes a role or heading the port does not
 *  hint-missing / hint-changed     accessibility hint present in the original and absent or different in the port
 *  state-mismatch                  selected / checked / disabled differs
 *  tree-order                      matched elements appear in a different tree order (NOT screen-reader focus order)
 *  hit-target                      interactive element smaller than 44 pt (iOS, web) or 48 dp (Android)
 *  contrast                        text/background contrast below WCAG AA (4.5, large text 3) in the port
 *
 * Every size and contrast finding is split into `regression` (original passes, port fails: fails the verdict) and
 * `inherited` (original fails too: a warning, because a faithful port must not be failed for the original's flaw).
 * The comparator never changes the replica verdict; it adds findings and its own verdict next to it.
 */

export interface A11yInput {
  ref: ElementTree;
  cand: ElementTree;
  /** Screenshots, for contrast measured from pixels when the trees carry no colours. */
  refPng?: PNG;
  candPng?: PNG;
}

export interface A11yOptions {
  /** Minimum interactive size in pt/dp. Default: 48 for android trees, 44 otherwise. */
  minTarget?: number;
  /** WCAG AA contrast for normal text. */
  contrastNormal: number;
  /** WCAG AA contrast for large text. */
  contrastLarge: number;
  /** Text boxes at least this tall (pt/dp) count as large text. */
  largeTextHeight: number;
  /** Slack (pt/dp) when comparing sizes, so rounding never decides. */
  sizeSlack: number;
  /** Minimum IoU to call two differently named boxes "the same element, renamed". */
  renameIou: number;
}

export const DEFAULT_A11Y_OPTIONS: A11yOptions = {
  contrastNormal: 4.5,
  contrastLarge: 3,
  largeTextHeight: 24,
  sizeSlack: 0.5,
  renameIou: 0.5,
};

const ZERO_WIDTH = /​|‌|‍|⁠|﻿|︎|️/g;
const norm = (s: string) =>
  s.normalize('NFKC').replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim().toLowerCase();
const nameOf = (i: TreeItem) => norm(i.name || i.text);
const HAS_TEXT = /[\p{L}\p{N}]/u;

const iou = (a: Rect, b: Rect) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
};

const inContent = (t: ElementTree, i: TreeItem) =>
  i.rect.y + i.rect.h > t.contentTop && i.rect.y < t.contentBottom;
const visible = (t: ElementTree) => t.items.filter((i) => !i.hidden && inContent(t, i));
const where = (i: TreeItem) => `"${(i.name || i.text).slice(0, 40)}"`;
const CONTROL = new Set(['button', 'link', 'textbox', 'checkbox', 'switch']);

interface Pair {
  ref: TreeItem;
  cand: TreeItem;
  refIndex: number;
  candIndex: number;
}

/** Same name, n-th with n-th in tree order. */
function matchByName(
  ref: TreeItem[],
  cand: TreeItem[],
): { pairs: Pair[]; unmatchedRef: TreeItem[]; unmatchedCand: TreeItem[] } {
  const pool = new Map<string, number[]>();
  cand.forEach((c, i) => {
    const k = nameOf(c);
    if (k) pool.set(k, [...(pool.get(k) ?? []), i]);
  });
  const used = new Set<number>();
  const pairs: Pair[] = [];
  const unmatchedRef: TreeItem[] = [];
  ref.forEach((r, ri) => {
    const k = nameOf(r);
    const list = (pool.get(k) ?? []).filter((i) => !used.has(i));
    // nearest unused candidate with the same name
    list.sort((a, b) => dist(cand[a].rect, r.rect) - dist(cand[b].rect, r.rect));
    const ci = list[0];
    if (ci === undefined) {
      unmatchedRef.push(r);
      return;
    }
    used.add(ci);
    pairs.push({ ref: r, cand: cand[ci], refIndex: ri, candIndex: ci });
  });
  return { pairs, unmatchedRef, unmatchedCand: cand.filter((_, i) => !used.has(i)) };
}

const dist = (a: Rect, b: Rect) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Boxes that overlap vertically without sharing a row (a switch beside the caption below it): their order is a judgement call, not a defect. */
const staggered = (a: Rect, b: Rect) => {
  const overlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const dc = Math.abs(a.y + a.h / 2 - (b.y + b.h / 2));
  return overlap > 0 && dc > Math.min(a.h, b.h) / 2;
};

/** Reading rank of each item: rows top to bottom (a row = vertical centres within half the smaller height), left to right inside a row. */
function readingRanks(items: TreeItem[]): Map<TreeItem, number> {
  const sorted = [...items].sort((p, q) => p.rect.y + p.rect.h / 2 - (q.rect.y + q.rect.h / 2));
  const rows: TreeItem[][] = [];
  for (const it of sorted) {
    const row = rows.find((r) => {
      const a = r[0].rect;
      const b = it.rect;
      return Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) <= Math.min(a.h, b.h) / 2;
    });
    if (row) row.push(it);
    else rows.push([it]);
  }
  const rank = new Map<TreeItem, number>();
  let n = 0;
  for (const r of rows) for (const it of r.sort((p, q) => p.rect.x - q.rect.x)) rank.set(it, n++);
  return rank;
}

function colorsOf(i: TreeItem, tree: ElementTree, png: PNG | undefined): { fg: Rgb; bg: Rgb } | null {
  const fg = i.style?.fg ? hexToRgb(i.style.fg) : null;
  const bg = i.style?.bg ? hexToRgb(i.style.bg) : null;
  if (fg && bg) return { fg, bg };
  if (!png || !HAS_TEXT.test(i.name || i.text) || i.rect.h > 60 || i.rect.h < 8) return null;
  const s = sampleColors(png, i.rect, tree.viewport.scale);
  return s ? { fg: s.fg, bg: s.bg } : null;
}

export function a11yComparator(overrides: Partial<A11yOptions> = {}): Comparator<A11yInput> {
  const o = { ...DEFAULT_A11Y_OPTIONS, ...overrides };
  return {
    id: 'a11y',
    description:
      'Accessibility trees of original and port: labels, roles, hints, states, tree order, hit targets and text contrast; findings with fix hints. Never changes the replica verdict.',
    compare: (input) => compareA11y(input, o),
  };
}

export function compareA11y(input: A11yInput, o: A11yOptions = DEFAULT_A11Y_OPTIONS): ComparatorResult {
  const { ref, cand } = input;
  const findings: Finding[] = [];
  const skipped: { rule: string; reason: string }[] = [];
  const rItems = visible(ref);
  const cItems = visible(cand);
  const { pairs, unmatchedRef } = matchByName(rItems, cItems);
  const cap = (t: ElementTree) => t.capabilities ?? {};
  const rolesOk = cap(ref).roles !== false && cap(cand).roles !== false;
  const interOk = cap(cand).interactivity !== false;
  const hintsOk = cap(ref).hints !== false && cap(cand).hints !== false;
  const minTarget = o.minTarget ?? (cand.source.startsWith('android') ? 48 : 44);

  const add = (f: Finding) => findings.push(f);

  // labels
  const renamedCand = new Set<TreeItem>();
  for (const r of unmatchedRef) {
    if (!nameOf(r)) continue;
    const near = cItems
      .filter((c) => !pairs.some((p) => p.cand === c) && !renamedCand.has(c))
      .map((c) => ({ c, v: iou(r.rect, c.rect) }))
      .filter((x) => x.v >= o.renameIou)
      .sort((a, b) => b.v - a.v)[0];
    if (near) {
      renamedCand.add(near.c);
      add({
        rule: 'label-changed',
        severity: 'error',
        scope: 'regression',
        where: where(r),
        message: `The original announces ${where(r)} here; the port announces "${near.c.name.slice(0, 40)}".`,
        hint: 'Give the port element the same accessible label as the original (accessibilityLabel / contentDescription / aria-label).',
      });
    } else {
      add({
        rule: 'label-missing',
        severity: 'error',
        scope: 'regression',
        where: where(r),
        message: `${where(r)} is announced in the original and has no accessible name in the port.`,
        hint: 'Add an accessible label with the same text, or expose the element to accessibility (not hidden, not decorative).',
      });
    }
  }
  if (interOk) {
    for (const c of cItems) {
      if (c.interactive && !c.name.trim())
        add({
          rule: 'unlabeled-control',
          severity: 'error',
          scope: 'regression',
          where: `${c.role} at ${Math.round(c.rect.x)},${Math.round(c.rect.y)}`,
          message: `An interactive ${c.role} has no accessible name in the port.`,
          hint: 'Add an accessible label that says what the control does.',
        });
    }
  } else {
    skipped.push({
      rule: 'unlabeled-control',
      reason: 'the port tree does not say which elements are interactive',
    });
  }

  // roles and headings
  if (rolesOk) {
    const roles = roleModel(ref, cand);
    for (const p of pairs) {
      const rr = p.ref.role;
      const cr = p.cand.role;
      if (rr === cr || roles.limited(rr, cr)) continue;
      if (rr === 'heading')
        add({
          rule: 'heading-lost',
          severity: 'error',
          scope: 'regression',
          where: where(p.ref),
          message: `${where(p.ref)} is a heading in the original and ${cr} in the port.`,
          hint: 'Mark the element as a heading (accessibilityTraits .isHeader / accessibilityHeading / aria heading).',
        });
      else if (CONTROL.has(rr) || rr === 'image')
        add({
          rule: 'role-mismatch',
          severity: 'error',
          scope: 'regression',
          where: where(p.ref),
          message: `${where(p.ref)} is a ${rr} in the original and a ${cr} in the port.`,
          hint: `Expose the element as a ${rr} so assistive technology announces and activates it correctly.`,
        });
    }
  } else
    skipped.push({
      rule: 'role-mismatch',
      reason: 'a tree has no roles or traits (the Maestro iOS hierarchy lists none)',
    });

  // hints
  if (hintsOk) {
    for (const p of pairs) {
      const rh = (p.ref.hint ?? '').trim();
      const ch = (p.cand.hint ?? '').trim();
      if (rh && !ch)
        add({
          rule: 'hint-missing',
          severity: 'error',
          scope: 'regression',
          where: where(p.ref),
          message: `${where(p.ref)} has the hint "${rh.slice(0, 50)}" in the original and none in the port.`,
          hint: 'Add the same accessibility hint (accessibilityHint / aria-description).',
        });
      else if (rh && ch && norm(rh) !== norm(ch))
        add({
          rule: 'hint-changed',
          severity: 'warn',
          scope: 'regression',
          where: where(p.ref),
          message: `${where(p.ref)} has a different hint in the port ("${ch.slice(0, 50)}" instead of "${rh.slice(0, 50)}").`,
          hint: 'Use the original hint text unless the change is intended.',
        });
    }
  } else skipped.push({ rule: 'hint-missing', reason: 'a tree cannot report hints' });

  // states
  for (const p of pairs) {
    const diffs: string[] = [];
    if (!!p.ref.disabled !== !!p.cand.disabled)
      diffs.push(p.ref.disabled ? 'disabled in the original only' : 'disabled in the port only');
    if (!!p.ref.selected !== !!p.cand.selected)
      diffs.push(p.ref.selected ? 'selected in the original only' : 'selected in the port only');
    if (!!p.ref.checked !== !!p.cand.checked)
      diffs.push(p.ref.checked ? 'checked in the original only' : 'checked in the port only');
    if (diffs.length)
      add({
        rule: 'state-mismatch',
        severity: 'error',
        scope: 'regression',
        where: where(p.ref),
        message: `${where(p.ref)}: ${diffs.join(', ')}.`,
        hint: 'Expose the same state (enabled, selected, checked) to accessibility, not only visually.',
      });
  }

  // tree order: the port's node list must follow the visual reading order wherever the original's does.
  const rankR = readingRanks(rItems);
  const rankC = readingRanks(cItems);
  const byCand = [...pairs].sort((a, b) => a.candIndex - b.candIndex);
  let inversions = 0;
  let firstInv: [Pair, Pair] | null = null;
  for (let i = 0; i < byCand.length; i++)
    for (let j = i + 1; j < byCand.length; j++) {
      const a = byCand[i];
      const b = byCand[j];
      if (staggered(a.cand.rect, b.cand.rect)) continue;
      const candBad = rankC.get(a.cand)! > rankC.get(b.cand)!;
      const refBad = a.refIndex < b.refIndex !== rankR.get(a.ref)! < rankR.get(b.ref)!;
      if (candBad && !refBad) {
        inversions++;
        firstInv ??= [a, b];
      }
    }
  if (firstInv)
    add({
      rule: 'tree-order',
      severity: 'error',
      scope: 'regression',
      where: `${where(firstInv[0].ref)} / ${where(firstInv[1].ref)}`,
      message: `${inversions} pair(s) of elements are listed against the reading order in the port (the original lists them in reading order), for example ${where(firstInv[0].ref)} comes before ${where(firstInv[1].ref)}.`,
      hint: 'List the elements in reading order in the port (view order, accessibilitySortPriority / traversal order): a screen reader walks the list.',
    });

  // hit targets
  let smallest = Number.POSITIVE_INFINITY;
  if (interOk) {
    for (const c of cItems) {
      if (!c.interactive) continue;
      const size = Math.min(c.rect.w, c.rect.h);
      smallest = Math.min(smallest, size);
      if (size + o.sizeSlack >= minTarget) continue;
      const m = pairs.find((p) => p.cand === c)?.ref ?? rItems.find((r) => iou(r.rect, c.rect) >= 0.5);
      const refSize = m ? Math.min(m.rect.w, m.rect.h) : Number.POSITIVE_INFINITY;
      const inherited = refSize + o.sizeSlack < minTarget;
      add({
        rule: 'hit-target',
        severity: inherited ? 'warn' : 'error',
        scope: inherited ? 'inherited' : 'regression',
        where: where(c),
        message: `${where(c)} is ${Math.round(size)} x ${Math.round(Math.max(c.rect.w, c.rect.h))} ${cand.source.startsWith('android') ? 'dp' : 'pt'}, below the ${minTarget} minimum${inherited ? ' (the original is below it too)' : ` (the original is ${Math.round(refSize)})`}.`,
        hint: `Make the tap area at least ${minTarget} x ${minTarget} (padding or a larger frame / hitSlop), without changing how it looks.`,
      });
    }
  } else
    skipped.push({ rule: 'hit-target', reason: 'the port tree does not say which elements are interactive' });

  // contrast
  let worstContrast = Number.POSITIVE_INFINITY;
  let contrastChecked = 0;
  for (const p of pairs) {
    const cc = colorsOf(p.cand, cand, input.candPng);
    if (!cc) continue;
    contrastChecked++;
    const ratio = contrastRatio(cc.fg, cc.bg);
    worstContrast = Math.min(worstContrast, ratio);
    const need = p.cand.rect.h >= o.largeTextHeight ? o.contrastLarge : o.contrastNormal;
    if (ratio >= need) continue;
    const rc = colorsOf(p.ref, ref, input.refPng);
    const refRatio = rc ? contrastRatio(rc.fg, rc.bg) : null;
    const inherited = refRatio !== null && refRatio < need;
    if (refRatio === null) continue; // no evidence that the original is better: do not guess a regression
    add({
      rule: 'contrast',
      severity: inherited ? 'warn' : 'error',
      scope: inherited ? 'inherited' : 'regression',
      where: where(p.cand),
      message: `${where(p.cand)} has contrast ${ratio.toFixed(2)}:1 in the port (needs ${need}:1)${inherited ? `; the original has ${refRatio.toFixed(2)}:1` : `; the original has ${refRatio.toFixed(2)}:1`}.`,
      hint: 'Use the original text and background colours (or a darker text colour) so the ratio reaches WCAG AA.',
    });
  }
  if (contrastChecked === 0)
    skipped.push({
      rule: 'contrast',
      reason: 'no colours in the trees and no screenshots to measure them from',
    });

  const errors = findings.filter((f) => f.severity === 'error');
  return {
    verdict: errors.length ? 'fail' : 'pass',
    findings,
    metrics: {
      refItems: rItems.length,
      candItems: cItems.length,
      matched: pairs.length,
      regressions: findings.filter((f) => f.scope === 'regression').length,
      inherited: findings.filter((f) => f.scope === 'inherited').length,
      ...(Number.isFinite(smallest) ? { smallestTarget: Math.round(smallest * 10) / 10 } : {}),
      ...(Number.isFinite(worstContrast) ? { worstContrast: Math.round(worstContrast * 100) / 100 } : {}),
    },
    ...(skipped.length ? { skipped } : {}),
  };
}
