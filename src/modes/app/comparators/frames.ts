/**
 * Element-frame match from `maestro hierarchy` JSON: every labelled element of the RN screen
 * must exist in the native screen (same accessibility label) at the same place and height.
 */

import type { Element, FrameResult, FrameRow, RowStatus } from '../../../core/types.js';

export type { Element, FrameResult, FrameRow, RowStatus } from '../../../core/types.js';

interface HierNode {
  attributes?: Record<string, string>;
  children?: HierNode[];
}

export interface ElementFilter {
  /** Ignore elements that end above this y (status bar), in pt. */
  topPt: number;
  /** Ignore elements that start below this y (home indicator), in pt. */
  bottomPt: number;
  /** Labels to skip (exact match or /regex/). */
  ignore?: string[];
}

const SYSTEM_LABELS = [/^Vertical scroll bar/, /^Horizontal scroll bar/, /^\d+%$/];

function parseBounds(b: string | undefined): [number, number, number, number] | null {
  const m = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(b ?? '');
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] : null;
}

function screenSize(root: HierNode): { w: number; h: number } {
  let best = { w: 0, h: 0 };
  (function walk(n: HierNode) {
    const b = parseBounds(n.attributes?.bounds);
    if (b && b[2] - b[0] > best.w) best = { w: b[2] - b[0], h: b[3] - b[1] };
    (n.children ?? []).forEach(walk);
  })(root);
  return best;
}

/** True when `label` equals one of `patterns` or matches one written as `/regex/flags`. */
export function matchesIgnore(label: string, ignore: string[]): boolean {
  return ignore.some((p) => {
    const m = /^\/(.*)\/([a-z]*)$/.exec(p);
    return m ? new RegExp(m[1], m[2]).test(label) : p === label;
  });
}

/** Labelled, visible, on-screen elements in reading order (top to bottom, then left to right). */
export function extractElements(json: unknown, filter: ElementFilter): Element[] {
  const root = json as HierNode;
  const size = screenSize(root);
  const out: Element[] = [];
  (function walk(n: HierNode) {
    const a = n.attributes ?? {};
    const own = (a.accessibilityText || a.text || a.title || '').trim();
    // an empty text field is named by its placeholder (`hintText`), as uiautomator reports it in `text` on Android (#469)
    const label = own || (a.hintText ?? '').trim();
    const placeholder = !own && label !== '';
    const b = parseBounds(a.bounds);
    if (label && b) {
      const e: Element = {
        label,
        x: b[0],
        y: b[1],
        w: b[2] - b[0],
        h: b[3] - b[1],
        ...(placeholder ? { placeholder: true as const } : {}),
      };
      const fullScreen = e.w >= size.w && e.h >= size.h - 1;
      const onScreen = e.y + e.h > filter.topPt && e.y < size.h - (size.h - filter.bottomPt) && e.x < size.w;
      const visible = e.w > 0 && e.h > 0 && e.y + e.h > 0 && e.y < size.h;
      if (
        visible &&
        onScreen &&
        !fullScreen &&
        e.y >= filter.topPt &&
        e.y < filter.bottomPt &&
        !SYSTEM_LABELS.some((r) => r.test(label)) &&
        !matchesIgnore(label, filter.ignore ?? [])
      ) {
        out.push(e);
      }
    }
    (n.children ?? []).forEach(walk);
  })(root);
  // de-duplicate identical nodes reported twice (wrappers), keep reading order
  const seen = new Set<string>();
  return out
    .filter((e) => {
      const k = `${e.label}|${e.x}|${e.y}|${e.w}|${e.h}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((p, q) => p.y - q.y || p.x - q.x);
}

/**
 * Pairs RN and native elements by label (n-th occurrence with n-th occurrence) and measures
 * the offset. Text-box rule: RN reports the stretched flex box while SwiftUI reports the glyph
 * box, so a native box inside the RN box with the same origin and height also passes.
 */
/** `textBoxRule: false` turns the text-box rule off: a width difference is then `off` like any other (see RwaConfig.textBoxRule). */
export function compareFrames(
  rn: Element[],
  native: Element[],
  tolPt: number,
  opts: { textBoxRule?: boolean } = {},
): FrameResult {
  const pool = new Map<string, Element[]>();
  for (const e of native) pool.set(e.label, [...(pool.get(e.label) ?? []), e]);
  const used = new Set<Element>();
  const rows: FrameRow[] = [];
  for (const a of rn) {
    const candidates = (pool.get(a.label) ?? []).filter((e) => !used.has(e));
    // nearest unused element with the same label
    const b = candidates.sort(
      (p, q) => Math.abs(p.y - a.y) + Math.abs(p.x - a.x) - (Math.abs(q.y - a.y) + Math.abs(q.x - a.x)),
    )[0];
    if (!b) {
      rows.push({ label: a.label, status: 'missing', delta: null, rn: a, native: null });
      continue;
    }
    used.add(b);
    const delta = Math.max(
      Math.abs(a.x - b.x),
      Math.abs(a.y - b.y),
      Math.abs(a.w - b.w),
      Math.abs(a.h - b.h),
    );
    let status: RowStatus = delta <= tolPt ? 'ok' : 'off';
    if (status === 'off' && opts.textBoxRule !== false) {
      const sameOrigin = Math.abs(a.x - b.x) <= tolPt && Math.abs(a.y - b.y) <= tolPt;
      const sameHeight = Math.abs(a.h - b.h) <= tolPt;
      const inside = b.x + b.w <= a.x + a.w + tolPt;
      // centred text: glyph box centred inside the RN box
      const centred =
        Math.abs(a.y - b.y) <= tolPt &&
        sameHeight &&
        Math.abs(a.x + a.w / 2 - (b.x + b.w / 2)) <= tolPt &&
        b.w <= a.w;
      const trailing =
        Math.abs(a.y - b.y) <= tolPt &&
        sameHeight &&
        Math.abs(a.x + a.w - (b.x + b.w)) <= tolPt &&
        b.w <= a.w;
      if ((sameOrigin && sameHeight && inside) || centred || trailing) status = 'text-box';
    }
    rows.push({ label: a.label, status, delta, rn: a, native: b });
  }
  const extra = native.filter((e) => !used.has(e)).map((e) => e.label);
  const matched = rows.filter((r) => r.native).length;
  return {
    rnElements: rn.length,
    nativeElements: native.length,
    matched,
    missing: rn.length - matched,
    withinPt: rows.filter((r) => r.status === 'ok').length,
    textBox: rows.filter((r) => r.status === 'text-box').length,
    worstDeltaPt: Math.max(0, ...rows.map((r) => (r.status === 'off' ? (r.delta ?? 0) : 0))),
    rows,
    extra,
  };
}

export function formatFrames(f: FrameResult): string {
  const lines = f.rows.map((r) => {
    const tag = { ok: 'ok   ', 'text-box': 'box  ', off: 'OFF  ', missing: 'MISS ' }[r.status];
    const n = r.native ? `native=[${r.native.x},${r.native.y},${r.native.w},${r.native.h}]` : 'native=—';
    return `  ${tag} ${r.delta === null ? '   ' : `d=${r.delta}`.padEnd(5)} ${r.label.slice(0, 40).padEnd(40)} rn=[${r.rn.x},${r.rn.y},${r.rn.w},${r.rn.h}] ${n}`;
  });
  if (f.extra.length) lines.push(`  extra in native: ${f.extra.slice(0, 12).join(', ')}`);
  return lines.join('\n');
}
