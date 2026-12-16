import { VERSION } from '../../../cli-help.js';
import { AdapterError, AdapterSession } from '../../../core/adapters/command.js';
import { validateDef } from '../../../core/adapters/schema.js';
import type { ApiConfig, Exchange, RunResult } from '../types.js';

/** What the report says about a command normaliser that ran (the review list: it can hide differences). */
export interface AppliedNormaliser {
  id: string;
  command: string;
  name: string;
  version: string;
  /** Bodies it received, over all runs. */
  items: number;
}

/** One body sent to a normaliser (protocol: `NormaliserItem`). */
export interface WireItem {
  kind: 'json' | 'text';
  value: unknown;
  side: string;
  request: string;
  method: string;
  path: string;
  status: number;
}

/** Bodies per call. A call is a batch so a corpus of thousands is a handful of round trips, not thousands. */
export const BATCH = 200;

const bodyItem = (e: Exchange): WireItem | undefined => {
  const base = { side: e.side, request: e.id, method: e.method, path: e.path, status: e.status };
  if (e.json !== undefined) return { kind: 'json', value: e.json, ...base };
  if (e.bodyText) return { kind: 'text', value: e.bodyText, ...base };
  return undefined;
};

/** Checks one call's result against what was sent: same length and order, the same kind of value. Returns the values. */
export function checkNormaliseResult(sent: WireItem[], result: Record<string, unknown>): unknown[] {
  const errs = validateDef(result, 'NormaliserNormaliseResult');
  if (errs.length) throw new Error(`invalid result: ${errs[0]}`);
  const items = (result as { items: { value: unknown }[] }).items;
  if (items.length !== sent.length)
    throw new Error(
      `sent ${sent.length} bodies and got ${items.length} back: it must answer every item, in order`,
    );
  return items.map((it, i) => {
    if (sent[i].kind === 'text' && typeof it.value !== 'string')
      throw new Error(`items[${i}] was text and came back as ${typeof it.value}: a text body stays a string`);
    return it.value;
  });
}

/**
 * Pre-pass for normalisers written in any language (`normalise.commands`, command-adapter protocol, kind `normaliser`):
 * every response body of every run goes through each command, in the order of the config, before the built-in rules
 * (ids, timestamps, ...) and the mask/ignore/sort settings run on what it returns. Returns COPIES of the runs; the
 * originals (and so `exchanges/*.jsonl`) keep the raw bodies.
 */
export async function applyCommandNormalisers(
  cfg: ApiConfig,
  runs: RunResult[],
): Promise<{ runs: RunResult[]; applied: AppliedNormaliser[] }> {
  const specs = cfg.normalise.commands ?? [];
  if (specs.length === 0) return { runs, applied: [] };
  let cur = runs;
  const applied: AppliedNormaliser[] = [];
  for (const spec of specs) {
    const wrap = (e: unknown): never => {
      if (e instanceof AdapterError)
        throw new Error(`normaliser "${spec.id}" (\`${spec.command}\`): ${e.message}`);
      if (e instanceof Error) throw new Error(`normaliser "${spec.id}" (\`${spec.command}\`): ${e.message}`);
      throw e;
    };
    let session: AdapterSession | undefined;
    try {
      session = await AdapterSession.open({
        command: spec.command,
        kind: 'normaliser',
        cwd: cfg.root,
        timeoutMs: spec.timeoutMs,
        clientVersion: VERSION,
      });
      const s = session;
      let count = 0;
      const next: RunResult[] = [];
      for (const run of cur) {
        const exchanges = run.exchanges.map((e) => ({ ...e }));
        const todo = exchanges.map((e, i) => ({ i, item: bodyItem(e) })).filter((x) => x.item) as {
          i: number;
          item: WireItem;
        }[];
        for (let at = 0; at < todo.length; at += BATCH) {
          const part = todo.slice(at, at + BATCH);
          const sent = part.map((x) => x.item);
          const r = await s.call('normalise', { items: sent, options: spec.options ?? {} });
          const values = checkNormaliseResult(sent, r);
          for (const [k, x] of part.entries()) {
            if (x.item.kind === 'json') exchanges[x.i].json = values[k];
            else exchanges[x.i].bodyText = values[k] as string;
          }
          count += sent.length;
        }
        next.push({ ...run, exchanges });
      }
      cur = next;
      applied.push({
        id: spec.id,
        command: spec.command,
        name: s.handshake.name,
        version: s.handshake.version,
        items: count,
      });
    } catch (e) {
      wrap(e);
    } finally {
      await session?.close();
    }
  }
  return { runs: cur, applied };
}
