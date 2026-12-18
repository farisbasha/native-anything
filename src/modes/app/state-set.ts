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
  /**
   * Missing states whose only reason is that the port's page did not render (blank, or its own error page) while every capture
   * is there and the original's page loaded. The harness worked; the port drew nothing. A planted-defect run counts such a state
   * as caught when its clean control rendered it (scripts/web-proof/defects-md.py); a proof fails it either way.
   */
  portNotLoaded: Set<string>;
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
  const portNotLoaded = new Set<string>();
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
    const captured = !gone.length;
    const origBlank = captured && notLoaded(o.refDir, n);
    if (origBlank)
      gone.push(`the original (${o.refDir}): the page did not load, its capture has no visible element`);
    let portBlank = captured && notLoaded(o.candDir, n);
    if (portBlank)
      gone.push(`the port (${o.candDir}): the page did not load, its capture has no visible element`);
    // the application drew its own error page instead ("Application error"): it threw, and the original's page shell is gone
    const lost = gone.length ? undefined : shellLost(o.refDir, o.candDir, n);
    if (lost) {
      portBlank = true;
      gone.push(
        `the port (${o.candDir}): the page did not load, it threw an exception and shows none of the ${lost} landmarks and headings of the original's state`,
      );
    }
    if (gone.length) missing.set(n, gone);
    if (portBlank && !origBlank) portNotLoaded.add(n);
  }
  return { names, missing, portNotLoaded };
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

type TreeItem = {
  role?: string;
  kind?: string;
  text?: string;
  name?: string;
  hidden?: boolean;
  visuallyHidden?: boolean;
};

function webItems(dir: string, name: string): TreeItem[] | undefined {
  const f = path.join(dir, `${name}.tree.json`);
  if (!fs.existsSync(f)) return undefined;
  try {
    const t = JSON.parse(fs.readFileSync(f, 'utf8')) as { source?: string; items?: TreeItem[] };
    return t.source === 'web' && Array.isArray(t.items) ? t.items : undefined;
  } catch {
    return undefined;
  }
}

/** Uncaught exceptions in the port's `<state>.page.json` (written with the console check) that the original's does not have. */
function newExceptions(refDir: string, candDir: string, name: string): number {
  const read = (dir: string): string[] | undefined => {
    const f = path.join(dir, `${name}.page.json`);
    if (!fs.existsSync(f)) return undefined;
    try {
      const p = JSON.parse(fs.readFileSync(f, 'utf8')) as { messages?: { kind?: string; text?: string }[] };
      return (p.messages ?? []).filter((m) => m.kind === 'exception').map((m) => m.text ?? '');
    } catch {
      return undefined;
    }
  };
  const cand = read(candDir);
  if (!cand) return 0;
  const ref = new Set(read(refDir) ?? []);
  return cand.filter((t) => !ref.has(t)).length;
}

/** The page shell of a web state: its shown landmarks and headings, each as role, element and words. */
function shellOf(items: TreeItem[]): Set<string> {
  const words = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  return new Set(
    items
      .filter((i) => (i.role === 'landmark' || i.role === 'heading') && !i.hidden && !i.visuallyHidden)
      .map((i) => `${i.role}|${i.kind ?? ''}|${words(i.text) || words(i.name)}`),
  );
}

/**
 * Whether the port's web state is a page the application replaced with its own error: the port's page threw an uncaught exception
 * the original's did not (recorded in `<state>.page.json` by the console check), AND it lost the whole page shell of the
 * original's state: the original shows at least two landmarks and headings, and the port shows none of them (same role, element
 * and words). Either alone is not enough: a page can throw and still draw (a failing analytics call), and a guard or redirect defect
 * shows another page with no exception, which is a real difference. Returns the size of the original's shell, else undefined.
 */
export function shellLost(refDir: string, candDir: string, name: string): number | undefined {
  const ref = webItems(refDir, name);
  const cand = webItems(candDir, name);
  if (!ref || !cand) return undefined;
  // the positive signal: the port's page threw an exception the original's did not. Without it a lost shell is a wrong page
  // (a guard that let a visitor through, a redirect that did not happen): a real difference, judged as usual
  const thrown = newExceptions(refDir, candDir, name);
  if (!thrown) return undefined;
  const want = shellOf(ref);
  if (want.size < 2) return undefined;
  const have = shellOf(cand);
  for (const k of want) if (have.has(k)) return undefined;
  return want.size;
}

export const missingMessage = (name: string, gone: string[]): string =>
  `state "${name}" was not captured in ${gone.join(' and ')}: it was not judged, so it fails`;

export const MISSING_HINT =
  'Read the log of that capture: the state could not be reached or the capture stopped before it. Capture it again; do not drop it from the flow.';
