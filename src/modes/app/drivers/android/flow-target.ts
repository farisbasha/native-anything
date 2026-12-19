import type { TreeItem } from '../../structural/types.js';

/**
 * Where a flow's `tap` goes on Android. The web driver clicks the control with the accessible name, scrolled into view; the Android
 * capture does the same on the tree the app itself declares (the in-app tree, where a pressable `Text` is a link even when uiautomator
 * does not call it clickable), and asks for a scroll first when the control is outside the visible area.
 */
export type TapPlan = { tap: [number, number] } | { scroll: 'up' | 'down' } | { error: string };

export interface Visible {
  /** Top and bottom of the area the app draws in, in dp (below the status bar, above the navigation bar). */
  top: number;
  bottom: number;
  /** Pixels per dp. */
  scale: number;
}

/** React Native joins a pressable's child labels with ", "; the web with a space. An emoji may carry a variation selector on one side. */
export const normName = (s: string): string => s.replace(/[︎️]/g, '').replace(/,\s+/g, ' ').replace(/\s+/g, '');

/** Part of a control within this distance of an edge is not a safe place to tap. */
const EDGE = 4;

export function planTap(items: TreeItem[], label: string, nth: number, visible: Visible): TapPlan {
  const controls = items.filter((i) => i.interactive);
  const want = normName(label);
  const exact = controls.filter((i) => normName(i.name) === want);
  const partial = controls.filter((i) => i.name && normName(i.name).includes(want));
  const hit = (exact.length ? exact : partial)[nth];
  if (!hit)
    return { error: `nothing with "${label}"; candidates: ${controls.map((i) => i.name).join(' | ')}` };
  const { y, h } = hit.rect;
  if (y < visible.top + EDGE) return { scroll: 'up' };
  if (y + h > visible.bottom - EDGE) return { scroll: 'down' };
  return {
    tap: [Math.round((hit.rect.x + hit.rect.w / 2) * visible.scale), Math.round((y + h / 2) * visible.scale)],
  };
}

/**
 * How far (dp) to scroll the main scroll view before typing into a field with this frame: 0 when it is fully in view (inside the
 * edges a tap uses), else what puts its centre at the centre of the visible area. Chrome's `focus()`, which the web driver calls
 * before it types, does the same: scroll into view if needed, centred (test/type-reveal.test.ts). Positive: the content moves up.
 */
export function planReveal(rect: { y: number; h: number }, visible: Visible): number {
  if (rect.y >= visible.top + EDGE && rect.y + rect.h <= visible.bottom - EDGE) return 0;
  return Math.round(rect.y + rect.h / 2 - (visible.top + visible.bottom) / 2);
}
