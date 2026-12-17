import { sleep } from '../../../../core/util/exec.js';
import type { Adb } from './adb.js';
import { parseUiDump, type UiNode } from './uidump.js';

/**
 * Settle on system-bar insets (flow tag `rwa-settle-insets`). After an activity closes, the window under it can lay out
 * for a while without its status-bar inset: its content starts at y 0, under the status bar. A capture then shows a
 * transient layout. With the tag, every capture of the flow first waits, on both sides alike, until the app's content
 * root (`android:id/content`) starts at the bottom of the status bar the system reports at run time (`dumpsys window`).
 * Nothing is read from a capture. After the timeout the capture goes ahead and the result says the window did not settle.
 */
export const INSETS_TIMEOUT_MS = 10_000;
export const INSETS_POLL_MS = 300;

/** Bottom edge, in device pixels, of the visible status bar inset in `dumpsys window` output; null when none. */
export function statusBarBottom(dumpsys: string): number | null {
  let best: number | null = null;
  for (const m of dumpsys.matchAll(
    /InsetsSource [^\n]*?type=statusBars frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\][^\n]*?visible=(true|false)/g,
  )) {
    const [top, bottom, visible] = [Number(m[2]), Number(m[4]), m[5] === 'true'];
    if (visible && top === 0 && bottom > 0) best = Math.max(best ?? 0, bottom);
  }
  return best;
}

/** Top edge of the app's content root in a uiautomator dump; null when the dump has none. */
export function contentTop(nodes: UiNode[]): number | null {
  const n = nodes.find((m) => m.id === 'android:id/content');
  return n ? n.y : null;
}

export interface InsetsSettle {
  /** The content root started at the status bar's bottom (or there was nothing to wait for). */
  settled: boolean;
  /** The status bar's bottom the system reported, px; null when no status bar is shown. */
  statusBar: number | null;
  /** The content root's top at the end, px. */
  contentTop: number | null;
  ms: number;
}

export async function waitForInsets(
  read: { statusBar: () => Promise<number | null>; contentTop: () => Promise<number | null> },
  o: { timeoutMs?: number; pollMs?: number; wait?: (ms: number) => Promise<void>; now?: () => number } = {},
): Promise<InsetsSettle> {
  const now = o.now ?? Date.now;
  const wait = o.wait ?? sleep;
  const start = now();
  const bar = await read.statusBar();
  let top = await read.contentTop();
  // no status bar shown, or no content root: there is nothing to wait for
  if (bar === null || top === null)
    return { settled: true, statusBar: bar, contentTop: top, ms: now() - start };
  while (top !== null && top < bar && now() - start < (o.timeoutMs ?? INSETS_TIMEOUT_MS)) {
    await wait(o.pollMs ?? INSETS_POLL_MS);
    top = await read.contentTop();
  }
  return { settled: top === null || top >= bar, statusBar: bar, contentTop: top, ms: now() - start };
}

/** `waitForInsets` against a device. */
export function waitForInsetsOn(adb: Adb, o: { timeoutMs?: number } = {}): Promise<InsetsSettle> {
  return waitForInsets(
    {
      statusBar: async () => statusBarBottom(await adb.sh('dumpsys window').catch(() => '')),
      contentTop: async () => contentTop(parseUiDump(await adb.uiDump().catch(() => ''))),
    },
    o,
  );
}
