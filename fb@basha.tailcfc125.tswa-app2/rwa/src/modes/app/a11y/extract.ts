import { type ElementTree, TREE_SCHEMA, type TreeItem } from '../structural/types.js';

/**
 * Accessibility trees from the capture formats we have:
 *  - Maestro iOS hierarchy JSON (`maestroToTree`): label, hint, enabled, bounds in pt. No roles, no traits, no
 *    clickable flag: the tree says so in `capabilities`, and the comparator skips what it cannot see.
 *  - Android uiautomator and the web driver already produce `ElementTree` (structural/adapters, drivers/web).
 * Tree order is the order the platform lists nodes. It is NOT the screen-reader focus order (VoiceOver and TalkBack
 * apply their own rules); the comparator calls it "tree order" and only compares it between original and port.
 */

interface HierNode {
  attributes?: Record<string, string>;
  children?: HierNode[];
}

const SYSTEM_LABELS = [
  /^Vertical scroll bar/,
  /^Horizontal scroll bar/,
  /^\d+%$/,
  /^Mobile Service$/,
  /battery power$/,
];
const STATUS_CLOCK = /^\d{1,2}:\d{2}\s?[AP]M$/i;

function bounds(b: string | undefined): [number, number, number, number] | null {
  const m = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(b ?? '');
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] : null;
}

export interface MaestroTreeOptions {
  /** Status bar height in pt: items above it are system chrome. */
  statusBarPt: number;
  /** Home indicator height in pt. */
  homeIndicatorPt: number;
  /** Pixels per pt, recorded in the tree (3 on an iPhone 16). */
  scale?: number;
}

export function maestroToTree(json: unknown, o: MaestroTreeOptions): ElementTree {
  const root = json as HierNode;
  let w = 0;
  let h = 0;
  (function size(n: HierNode) {
    const b = bounds(n.attributes?.bounds);
    if (b && b[2] - b[0] > w) {
      w = b[2] - b[0];
      h = b[3] - b[1];
    }
    for (const c of n.children ?? []) size(c);
  })(root);
  const items: TreeItem[] = [];
  const seen = new Set<string>();
  const walk = (n: HierNode, depth: number) => {
    const a = n.attributes ?? {};
    const label = (a.accessibilityText || a.text || a.title || '').replace(/\s+/g, ' ').trim();
    const b = bounds(a.bounds);
    if (label && b) {
      const rect = { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] };
      const key = `${label}|${rect.x}|${rect.y}|${rect.w}|${rect.h}`;
      const chrome =
        SYSTEM_LABELS.some((r) => r.test(label)) ||
        rect.y + rect.h <= o.statusBarPt ||
        rect.y >= h - o.homeIndicatorPt ||
        (STATUS_CLOCK.test(label) && rect.y < o.statusBarPt);
      const fullScreen = rect.w >= w && rect.h >= h - 1;
      if (!seen.has(key) && !chrome && !fullScreen && rect.w > 0 && rect.h > 0) {
        seen.add(key);
        items.push({
          id: `n${items.length}`,
          role: 'container',
          name: label,
          text: '',
          rect,
          depth,
          interactive: false,
          ...(a.hintText ? { hint: a.hintText } : {}),
          ...(a.enabled === 'false' ? { disabled: true } : {}),
          ...(a.selected === 'true' ? { selected: true } : {}),
          ...(a.checked === 'true' ? { checked: true } : {}),
        });
      }
    }
    for (const c of n.children ?? []) walk(c, depth + 1);
  };
  walk(root, 0);
  return {
    schema: TREE_SCHEMA,
    source: 'ios-maestro',
    viewport: { w, h, scale: o.scale ?? 3 },
    contentTop: o.statusBarPt,
    contentBottom: h - o.homeIndicatorPt,
    items,
    capabilities: {
      boxes: false,
      headings: false,
      textStyle: false,
      roles: false,
      interactivity: false,
      hints: true,
    },
  };
}
