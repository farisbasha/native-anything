import fs from 'node:fs';
import path from 'node:path';

/**
 * Which states a comparison must judge, and which of them cannot be judged because a capture is not there. A capture that stopped
 * half way leaves files out; comparing only what both folders happen to hold would report "all states pass" for the rest.
 * So a state that one side lacks is a FAILED state, never a skipped one.
 */
export interface StateSet {
  /** Every state to report, sorted. */
  names: string[];
  /** State name -> what is missing, in words. States not listed here are complete. */
  missing: Map<string, string[]>;
}

export function captureNames(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(ext) && !f.endsWith('.uia.tree.json') && !/\.failed\.\w+(\.\w+)?$/.test(f))
    .map((f) => f.slice(0, -ext.length))
    .sort();
}

/**
 * `expected` (the states of a flow file, or `--state`) is what must be there. Without it the states are those that EITHER side has.
 * Every noise folder must hold every judged state too: a state captured once has no measured noise.
 */
export function stateSet(o: {
  refDir: string;
  candDir: string;
  ext: '.tree.json' | '.png';
  expected?: string[];
  noise?: [string, string][];
}): StateSet {
  const have = (dir: string, n: string) => fs.existsSync(path.join(dir, `${n}${o.ext}`));
  const names = [
    ...new Set(o.expected ?? [...captureNames(o.refDir, o.ext), ...captureNames(o.candDir, o.ext)]),
  ].sort();
  const missing = new Map<string, string[]>();
  for (const n of names) {
    const gone = [
      ...(have(o.refDir, n) ? [] : [`the original (${o.refDir})`]),
      ...(have(o.candDir, n) ? [] : [`the port (${o.candDir})`]),
      ...[...new Set((o.noise ?? []).flat())]
        .filter(
          (d) => path.resolve(d) !== path.resolve(o.refDir) && path.resolve(d) !== path.resolve(o.candDir),
        )
        .filter((d) => !have(d, n))
        .map((d) => `the noise capture ${d}`),
    ];
    // a capture with nothing on it is a page that never loaded (an error page, a crash before the first render): not judged
    for (const [who, dir] of [
      ['the original', o.refDir],
      ['the port', o.candDir],
    ] as const)
      if (!gone.length && notLoaded(dir, n))
        gone.push(`${who} (${dir}): the page did not load, its capture has no visible element`);
    if (gone.length) missing.set(n, gone);
  }
  return { names, missing };
}

/**
 * Whether the element tree of a captured state is empty: no element with text, a name or a size. Only element trees of a web capture
 * (`source: "web"`) are read; a state without a tree is left to the caller.
 */
export function notLoaded(dir: string, name: string): boolean {
  const f = path.join(dir, `${name}.tree.json`);
  if (!fs.existsSync(f)) return false;
  try {
    const t = JSON.parse(fs.readFileSync(f, 'utf8')) as {
      source?: string;
      items?: { text?: string; name?: string; rect?: { w: number; h: number } }[];
    };
    if (t.source !== 'web' || !Array.isArray(t.items)) return false;
    return !t.items.some(
      (i) => (i.text ?? '').trim() || (i.name ?? '').trim() || (i.rect && i.rect.w > 0 && i.rect.h > 0),
    );
  } catch {
    return false;
  }
}

export const missingMessage = (name: string, gone: string[]): string =>
  `state "${name}" was not captured in ${gone.join(' and ')}: it was not judged, so it fails`;

export const MISSING_HINT =
  'Read the log of that capture: the state could not be reached or the capture stopped before it. Capture it again; do not drop it from the flow.';
