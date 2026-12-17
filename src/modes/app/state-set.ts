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
    if (gone.length) missing.set(n, gone);
  }
  return { names, missing };
}

export const missingMessage = (name: string, gone: string[]): string =>
  `state "${name}" was not captured in ${gone.join(' and ')}: it was not judged, so it fails`;

export const MISSING_HINT =
  'Read the log of that capture: the state could not be reached or the capture stopped before it. Capture it again; do not drop it from the flow.';
