import { entryApp, type Ledger, type LedgerEntry, PRIMARY_APP, type StackVersion } from './ledger.js';

/** Days after which a proof counts as old, and the quiet times that flag a pack. */
export const STALE_DAYS = 120;
export const UNMAINTAINED_DAYS = 60;
export const ARCHIVED_DAYS = 180;
/** Entries that count for the per-item pass rate. */
export const RATE_WINDOW = 10;

const day = 86_400_000;

export interface MatrixRow {
  /** Stack id from the stacks registry (`fastify`, `node`). */
  id: string;
  /** Version the latest deciding proof used, and the date of that proof. */
  proven: string;
  provenOn: string;
  /** What the latest fresh run used (newest versions), when it differs or exists. */
  current?: string;
  currentOn?: string;
  currentResult?: string;
}

export interface Freshness {
  /** `stale`, `demoted`, `unmaintained`, `archived` (orthogonal to the status). */
  flags: string[];
  /** One line per flag, for the catalog and `rwa pack check`. */
  notes: string[];
  matrix: MatrixRow[];
  /**
   * Items whose result differed between recent runs with the same inputs: the same judge commit and the same port tree.
   * Only the original, the runner or the port's own nondeterminism can explain those. Counts are over the whole window.
   */
  flaky: { id: string; passed: number; runs: number }[];
  /**
   * Items that did not pass in every one of the last runs (0 < passes < runs) but never differed between runs with the
   * same inputs: the judge or the port changed in between (a stricter judge, a fix). Not flakiness.
   */
  changed: { id: string; passed: number; runs: number }[];
  /** Passing items of the newest report over its total, and the number of entries behind the rate. */
  items?: { passed: number; total: number; runs: number };
  waivers?: number;
}

const major = (v: string): number => {
  const m = /(\d+)/.exec(v);
  return m ? Number(m[1]) : Number.NaN;
};
const date = (iso: string): string => iso.slice(0, 10);
const byId = (xs: StackVersion[]): Map<string, string> => new Map(xs.map((s) => [s.id, s.version]));

function itemResults(e: LedgerEntry): Map<string, boolean> {
  const out = new Map<string, boolean>();
  const rs = (e.report as { results?: { id?: string; status?: string }[] } | undefined)?.results;
  for (const r of Array.isArray(rs) ? rs : [])
    if (typeof r.id === 'string') out.set(r.id, r.status === 'pass');
  return out;
}

/** Flags, version matrix and flakiness of one pack. Pure: the ledger and the clock are the only inputs. */
export function freshness(ledger: Ledger | undefined, pack: string, now: Date): Freshness {
  const out: Freshness = { flags: [], notes: [], matrix: [], flaky: [], changed: [] };
  if (!ledger?.root) return out;
  // The matrix, pass rate and flaky items describe ONE application: the pack's first (entries without `app`). Another
  // application's entries (docs/proof-ledger.md, "More than one application") would mix versions and items of different
  // apps; they are reported by the status and the catalog's "proven on N applications" instead.
  const counted = ledger.forPack(pack).filter((e) => e.counts && e.meta.result !== 'cancelled');
  const first = counted.filter((e) => entryApp(e) === PRIMARY_APP);
  const all = first.length ? first : counted;
  const deciding = all.filter((e) => e.meta.kind !== 'fresh');
  const fresh = all.filter((e) => e.meta.kind === 'fresh');
  const latest = deciding[0];
  const mk = ledger.markers[pack] ?? {};
  if (latest) {
    out.waivers = latest.meta.waivers;
    if (latest.meta.result !== 'pass' && deciding.slice(1).some((e) => e.meta.result === 'pass')) {
      out.flags.push('demoted');
      out.notes.push(
        `demoted: the ${latest.meta.kind} proof of ${date(latest.meta.recorded)} did not pass (${latest.meta.run.url})`,
      );
    }
    const t = Date.parse(latest.meta.recorded);
    if (!Number.isNaN(t) && (now.getTime() - t) / day > STALE_DAYS) {
      out.flags.push('stale');
      out.notes.push(`stale: the proof is older than ${STALE_DAYS} days`);
    }
    const pass = [...deciding].find((e) => e.meta.result === 'pass') ?? latest;
    const proven = byId(pass.meta.stack);
    const cur = fresh.find((e) => e.meta.recorded > pass.meta.recorded);
    const curStack = cur ? byId(cur.meta.stack) : new Map<string, string>();
    for (const [id, version] of proven)
      out.matrix.push({
        id,
        proven: version,
        provenOn: date(pass.meta.recorded),
        current: cur ? curStack.get(id) : undefined,
        currentOn: cur ? date(cur.meta.recorded) : undefined,
        currentResult: cur?.meta.result,
      });
    if (cur && cur.meta.result !== 'pass' && !out.flags.includes('stale')) {
      out.flags.push('stale');
      const moved = out.matrix
        .filter((r) => r.current && r.current !== r.proven)
        .map(
          (r) =>
            `${r.id} ${r.proven} to ${r.current}${major(r.current as string) > major(r.proven) ? ' (new major)' : ''}`,
        );
      out.notes.push(
        `stale: the fresh run of ${date(cur.meta.recorded)} on the newest versions ${cur.meta.result === 'fail' ? 'failed' : 'could not run'}${moved.length ? `: ${moved.join(', ')}` : ''}`,
      );
    }
    const window = all.slice(0, RATE_WINDOW).filter((e) => e.report);
    const tallies = new Map<string, { passed: number; runs: number }>();
    // Results per item and per set of inputs (judge commit, port tree): a difference inside one set is flakiness.
    const byInputs = new Map<string, Map<string, Set<boolean>>>();
    for (const e of window) {
      const inputs = `${e.meta.judge?.sha ?? ''}|${e.meta.port?.tree ?? ''}`;
      for (const [id, ok] of itemResults(e)) {
        const t2 = tallies.get(id) ?? { passed: 0, runs: 0 };
        t2.runs++;
        if (ok) t2.passed++;
        tallies.set(id, t2);
        const per = byInputs.get(id) ?? new Map<string, Set<boolean>>();
        per.set(inputs, (per.get(inputs) ?? new Set<boolean>()).add(ok));
        byInputs.set(id, per);
      }
    }
    for (const [id, t2] of tallies) {
      if (!(t2.passed > 0 && t2.passed < t2.runs)) continue;
      const sameInputs = [...(byInputs.get(id)?.values() ?? [])].some((s) => s.size > 1);
      (sameInputs ? out.flaky : out.changed).push({ id, ...t2 });
    }
    const order = (
      a: { id: string; passed: number; runs: number },
      b: { id: string; passed: number; runs: number },
    ) => a.passed / a.runs - b.passed / b.runs || a.id.localeCompare(b.id);
    out.flaky.sort(order);
    out.changed.sort(order);
    const items = itemResults(latest);
    out.items = {
      passed: [...items.values()].filter(Boolean).length,
      total: items.size,
      runs: window.length,
    };
  }
  if (mk.unmaintained) {
    out.flags.push('unmaintained');
    out.notes.push(
      `unmaintained: no maintainer response since ${date(mk.unmaintained.since)}${mk.unmaintained.issue ? ` (issue #${mk.unmaintained.issue})` : ''}`,
    );
  }
  if (mk.archived) {
    out.flags.push('archived');
    out.notes.push(`archived since ${date(mk.archived.since)}: removed from npm at the next release`);
  }
  return out;
}
