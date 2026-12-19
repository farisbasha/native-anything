/**
 * Expected-screen check: a capture counts only when the app shows the screen the config asked for. A screen may list
 * `expect` labels (exact or `/regex/`) that must be in the accessibility tree; each is matched against every element's
 * label and against each line of a merged label ("Name\ne.g. Stretch for 10 minutes" has the line "Name"). On a miss the
 * screen is opened once more; a second miss fails the capture with what was on screen, so a wrong screen is never judged.
 */

import { extractElements, matchesIgnore } from '../../comparators/frames.js';

/** The `expect` labels that no element of the hierarchy carries. */
export function missingExpected(hierarchy: unknown, expect: readonly string[]): string[] {
  const labels = extractElements(hierarchy, { topPt: 0, bottomPt: Number.POSITIVE_INFINITY }).map(
    (e) => e.label,
  );
  const candidates = new Set<string>();
  for (const l of labels) {
    candidates.add(l);
    for (const line of l.split('\n')) if (line.trim()) candidates.add(line.trim());
  }
  return expect.filter((p) => ![...candidates].some((c) => matchesIgnore(c, [p])));
}

/** A few of the labels that were on screen, for the error message. */
export function onScreenSummary(hierarchy: unknown, max = 8): string {
  const labels = extractElements(hierarchy, { topPt: 0, bottomPt: Number.POSITIVE_INFINITY }).map((e) =>
    JSON.stringify(e.label.split('\n')[0]),
  );
  if (!labels.length) return 'no labelled element';
  return labels.length > max
    ? `${labels.slice(0, max).join(', ')} and ${labels.length - max} more`
    : labels.join(', ');
}

export interface ExpectDeps {
  /** Reads the accessibility tree of the screen as it is now (Maestro on iOS). */
  read: () => Promise<unknown>;
  /** Opens the screen again and waits for a stable frame. */
  reopen: () => Promise<void>;
  /** Keeps the tree of each attempt as evidence (attempt 1 or 2). */
  save?: (hierarchy: unknown, attempt: number) => void;
  warn?: (msg: string) => void;
}

/**
 * Resolves when the expected labels are on screen (opening it once more after a miss); throws `capture failed: ...`
 * otherwise. Resolves at once when `expect` is empty.
 */
export async function ensureExpectedScreen(
  expect: readonly string[] | undefined,
  label: { screen: string; side: string },
  deps: ExpectDeps,
): Promise<{ reopened: boolean }> {
  if (!expect?.length) return { reopened: false };
  let tree = await deps.read();
  deps.save?.(tree, 1);
  let missing = missingExpected(tree, expect);
  if (!missing.length) return { reopened: false };
  deps.warn?.(
    `${label.side} ${label.screen}: not the expected screen (missing ${missing.map((m) => JSON.stringify(m)).join(', ')}; ` +
      `on screen: ${onScreenSummary(tree)}); opening it once more`,
  );
  await deps.reopen();
  tree = await deps.read();
  deps.save?.(tree, 2);
  missing = missingExpected(tree, expect);
  if (!missing.length) return { reopened: true };
  throw new Error(
    `capture failed: ${label.side} ${label.screen} is not the expected screen after opening it twice: missing ` +
      `${missing.map((m) => JSON.stringify(m)).join(', ')}; on screen: ${onScreenSummary(tree)}`,
  );
}
