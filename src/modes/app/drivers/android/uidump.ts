import type { Element, ElementFilter } from '../../comparators/frames.js';

/** One `<node>` of a `uiautomator dump`, bounds in device pixels. */
export interface UiNode {
  text: string;
  desc: string;
  id: string;
  cls: string;
  pkg: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] === '#') {
      const code =
        e[1].toLowerCase() === 'x' ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? '';
  });
}

/** Parses the flat node list of a uiautomator dump (tree structure is not needed for frames). */
export function parseUiDump(xml: string): UiNode[] {
  const nodes: UiNode[] = [];
  for (const tag of xml.matchAll(/<node\s([^>]*?)\/?>/g)) {
    const attrs: Record<string, string> = {};
    for (const a of tag[1].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]] = decodeXml(a[2]);
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(attrs.bounds ?? '');
    if (!b) continue;
    const [l, t, r, bt] = [Number(b[1]), Number(b[2]), Number(b[3]), Number(b[4])];
    nodes.push({
      text: attrs.text ?? '',
      desc: attrs['content-desc'] ?? '',
      id: attrs['resource-id'] ?? '',
      cls: attrs.class ?? '',
      pkg: attrs.package ?? '',
      x: l,
      y: t,
      w: r - l,
      h: bt - t,
    });
  }
  return nodes;
}

const SYSTEMUI = 'com.android.systemui';

/** Status bar and navigation bar heights in px, read from the system UI nodes in the dump. */
export function systemInsets(nodes: UiNode[], screenH: number): { top: number; bottom: number } {
  let top = 0;
  let bottom = 0;
  for (const n of nodes) {
    if (n.pkg !== SYSTEMUI) continue;
    if (n.y <= 0 && n.h > 0 && n.h < screenH / 6) top = Math.max(top, n.y + n.h);
    if (n.y + n.h >= screenH && n.h < screenH / 6) bottom = Math.max(bottom, n.h);
  }
  return { top, bottom };
}

const matchesIgnore = (label: string, ignore: string[]): boolean =>
  ignore.some((p) => {
    const m = /^\/(.*)\/([a-z]*)$/.exec(p);
    return m ? new RegExp(m[1], m[2]).test(label) : p === label;
  });

/**
 * Labelled, visible, on-screen elements in dp (px / scale), reading order. Label = content
 * description, else text. System UI nodes and full-screen wrappers are dropped. `filter` is in dp.
 */
export function extractAndroidElements(
  nodes: UiNode[],
  scale: number,
  screen: { w: number; h: number },
  filter: ElementFilter,
): Element[] {
  const dp = (v: number) => Math.round((v / scale) * 10) / 10;
  const out: Element[] = [];
  for (const n of nodes) {
    if (n.pkg === SYSTEMUI) continue;
    const label = (n.desc || n.text).trim();
    if (!label) continue;
    if (n.w <= 0 || n.h <= 0 || n.y + n.h <= 0 || n.y >= screen.h || n.x >= screen.w) continue;
    if (n.w >= screen.w && n.h >= screen.h - 1) continue;
    const e: Element = { label, x: dp(n.x), y: dp(n.y), w: dp(n.w), h: dp(n.h) };
    if (e.y < filter.topPt || e.y >= filter.bottomPt) continue;
    if (matchesIgnore(label, filter.ignore ?? [])) continue;
    out.push(e);
  }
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
 * Elements as the Maestro-shaped tree the noise-floor loader reads (`original-hierarchy.json`):
 * one root the size of the screen, one child per element, bounds in dp rounded to whole units.
 * Only the noise-floor files use it; parity runs keep the exact one-decimal dp values.
 */
export function elementsToHierarchy(els: Element[], screenDp: { w: number; h: number }): unknown {
  const b = (x: number, y: number, w: number, h: number) =>
    `[${Math.round(x)},${Math.round(y)}][${Math.round(x + w)},${Math.round(y + h)}]`;
  return {
    attributes: { bounds: b(0, 0, screenDp.w, screenDp.h) },
    children: els.map((e) => ({ attributes: { text: e.label, bounds: b(e.x, e.y, e.w, e.h) } })),
  };
}
