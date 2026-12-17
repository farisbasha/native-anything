/**
 * How a judge config changed since the lock (HARNESS-DESIGN 1.4). The lock stores the parsed judge view, so rwa can
 * tell the direction of a change:
 *
 * - `added` (a request, screen, state or probe) and `tightened` (a smaller tolerance or threshold, a larger minimum)
 *   need nothing: the next `rwa prove` updates the lock and logs `judge-lock-updated`;
 * - everything else (`removed`, `edited`, `loosened`, `masked`: a mask, flat, ignore or waiver added outside the
 *   waiver flow) needs `rwa judge relock --reason "..."`.
 *
 * Every change of either kind makes passed units stale: they were proved against the old judge.
 */
export type JudgeChangeKind = 'added' | 'tightened' | 'loosened' | 'removed' | 'edited' | 'masked';

export interface JudgeChange {
  /** JSON pointer into the judge view. */
  path: string;
  kind: JudgeChangeKind;
}

/** Keys whose entries excuse differences: any change under them (at any depth) is `masked`. */
const EXCUSE = /waiver|mask|ignore|flat|exclude|skip|allow|normali[sz]|tolera(nt|tion)s?$|offsets?$/i;

/**
 * Lists where a new entry only adds to what is checked, by path (indices as `N`): API corpus sources and their
 * requests, app screens, web states. Every other list is a change that needs a relock.
 */
const CHECK_LISTS = [/^\/corpus$/, /^\/corpus\/N\/requests$/, /^\/screens$/, /^\/states$/];

/**
 * Numbers with a known direction, by path, taken from the three config types (src/core/scoring.ts Thresholds,
 * RwaConfig.web, the API body options). `up`: a larger value is stricter. Every other number needs a relock.
 */
const DIRECTION: [RegExp, 'up' | 'down'][] = [
  [/^\/thresholds\/(inkMatch|closeInkMatch|closeFrameShare)$/, 'up'],
  [/^\/thresholds\/(framePt|maxClusterPx|textColourDelta)$/, 'down'],
  [/^\/web\/pixelBudget\/maxDiffPx$/, 'down'],
  [/^\/normalise\/body\/floatTolerance$/, 'down'],
];

const shape = (at: string) => at.replace(/\/\d+(?=\/|$)/g, '/N');

const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : x,
  );

const esc = (k: string) => k.replace(/~/g, '~0').replace(/\//g, '~1');

function diff(a: unknown, b: unknown, at: string, excused: boolean, out: JudgeChange[]): void {
  if (canon(a) === canon(b)) return;
  // a number with a known direction is judged by it, even inside a normalise block
  const dir =
    typeof a === 'number' && typeof b === 'number' && DIRECTION.find(([r]) => r.test(shape(at)))?.[1];
  if (dir)
    return void out.push({ path: at, kind: (dir === 'up' ? b > a : b < a) ? 'tightened' : 'loosened' });
  const isObj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  // inside an excuse block, walk objects so a known number (floatTolerance) is still judged by its direction
  if (excused && !(isObj(a) && isObj(b))) return void out.push({ path: at, kind: 'masked' });
  if (Array.isArray(a) && Array.isArray(b)) {
    const left = new Map<string, number>();
    for (const x of a) left.set(canon(x), (left.get(canon(x)) ?? 0) + 1);
    let added = 0;
    for (const x of b) {
      const n = left.get(canon(x)) ?? 0;
      if (n > 0) left.set(canon(x), n - 1);
      else added++;
    }
    const missing = [...left.values()].reduce((s, n) => s + n, 0);
    if (missing === 0 && added === 0) return; // reordered only
    if (missing === 0 && CHECK_LISTS.some((r) => r.test(shape(at))))
      return void out.push({ path: at, kind: 'added' });
    // same length, items edited in place: recurse by index for a finer answer
    if (a.length === b.length) {
      for (let i = 0; i < a.length; i++) diff(a[i], b[i], `${at}/${i}`, false, out);
      return;
    }
    return void out.push({ path: at, kind: missing ? 'removed' : 'edited' });
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    for (const k of [...new Set([...Object.keys(ao), ...Object.keys(bo)])].sort()) {
      const p = `${at}/${esc(k)}`;
      const ex = excused || EXCUSE.test(k);
      if (!(k in bo)) out.push({ path: p, kind: ex ? 'masked' : 'removed' });
      else if (!(k in ao))
        out.push({
          path: p,
          // a new list of checks (`screens` where there was none) adds; any other new key edits the judge
          kind: ex
            ? 'masked'
            : CHECK_LISTS.some((r) => r.test(shape(p))) && Array.isArray(bo[k])
              ? 'added'
              : 'edited',
        });
      else diff(ao[k], bo[k], p, ex, out);
    }
    return;
  }
  out.push({ path: at, kind: 'edited' });
}

/** Every change from the locked judge view `a` to the current one `b`. `$files` digests are corpus files: edited. */
export function diffJudge(a: Record<string, unknown>, b: Record<string, unknown>): JudgeChange[] {
  const out: JudgeChange[] = [];
  const { $files: fa, ...ra } = a;
  const { $files: fb, ...rb } = b;
  diff(ra, rb, '', false, out);
  const files = { ...((fa as Record<string, string>) ?? {}), ...((fb as Record<string, string>) ?? {}) };
  for (const f of Object.keys(files).sort()) {
    const x = (fa as Record<string, string> | undefined)?.[f];
    const y = (fb as Record<string, string> | undefined)?.[f];
    if (x !== y) out.push({ path: `/$files/${esc(f)}`, kind: x && y ? 'edited' : x ? 'removed' : 'added' });
  }
  return out;
}

export const ALLOWED_KINDS: readonly JudgeChangeKind[] = ['added', 'tightened'];

/** True when at least one change is not of an allowed kind (it needs `rwa judge relock --reason`). */
export const needsRelock = (changes: JudgeChange[]): boolean =>
  changes.some((c) => !ALLOWED_KINDS.includes(c.kind));

export const describeChanges = (changes: JudgeChange[]): string =>
  changes.map((c) => `${c.kind} ${c.path || '/'}`).join(', ');
