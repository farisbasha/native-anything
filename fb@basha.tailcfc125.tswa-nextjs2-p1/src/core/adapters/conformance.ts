import fs from 'node:fs';
import path from 'node:path';

import { AdapterError, AdapterSession, type CommandAdapterOptions } from './command.js';
import { ADAPTER_PROTOCOL, type AdapterKind, OPTIONAL_OPS, REQUIRED_OPS } from './protocol.js';
import { validateDef } from './schema.js';

/**
 * The conformance kit for command adapters: runs an external adapter against the project's fixtures and prints a
 * pass/fail table, so a third party can prove an adapter before anyone runs it on a real project.
 * `rwa conformance <kind> -- <command>`. Guide: docs/contributing/adapters.md.
 */
export const CONFORMANCE_SCHEMA = 'rewrite-anything/adapter-conformance@0';

export type CheckStatus = 'pass' | 'fail' | 'skip';

export interface ConformanceCheck {
  id: string;
  title: string;
  status: CheckStatus;
  detail?: string;
}

export interface ConformanceReport {
  schema: typeof CONFORMANCE_SCHEMA;
  kind: AdapterKind;
  command: string;
  adapter?: { name: string; version: string; capabilities: string[] };
  checks: ConformanceCheck[];
  summary: { pass: number; fail: number; skip: number };
  /** `pass` only when no check failed and the handshake worked. Skipped checks are listed, never hidden. */
  verdict: 'pass' | 'fail';
}

export interface ConformanceOptions {
  kind: AdapterKind;
  command: string;
  cwd: string;
  /** Per-call timeout in ms (default 20 000: a conformance call is tiny). */
  timeoutMs?: number;
  /** importer: a file or folder in the adapter's own format; detector: a sample project folder; normaliser: a JSON file with a list of items `{kind, value}` to normalise. Without it only the input-error checks run. */
  source?: string;
  /** importer: the expected `requests` array; the output must equal it. detector: the expected `[{dir, frameworkId}]`. normaliser: the expected `value` of every source item, in order. */
  golden?: unknown;
  /** Free-form adapter settings (`params.options`): connection settings of a db-adapter, importer options... */
  options?: Record<string, unknown>;
  /** db-adapter: extra golden queries (`{sql, rows}`) for a seeded database. */
  queries?: { sql: string; rows: unknown[] }[];
  clientVersion?: string;
}

class Skip extends Error {}
const skip = (why: string): never => {
  throw new Skip(why);
};
const must = (cond: unknown, msg: string): void => {
  if (!cond) throw new Error(msg);
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const msg = (e: unknown) =>
  e instanceof AdapterError ? `${e.code}: ${e.message}` : String(e instanceof Error ? e.message : e);

/** Runs every check of the kind against the command. Never throws for an adapter's misbehaviour. */
export async function runAdapterConformance(o: ConformanceOptions): Promise<ConformanceReport> {
  const checks: ConformanceCheck[] = [];
  const base: CommandAdapterOptions = {
    command: o.command,
    kind: o.kind,
    cwd: o.cwd,
    timeoutMs: o.timeoutMs ?? 20_000,
    clientVersion: o.clientVersion,
  };
  const run = async (id: string, title: string, f: () => Promise<void>) => {
    try {
      await f();
      checks.push({ id, title, status: 'pass' });
    } catch (e) {
      if (e instanceof Skip) checks.push({ id, title, status: 'skip', detail: e.message });
      else checks.push({ id, title, status: 'fail', detail: msg(e) });
    }
  };

  // 1. a session that must handshake
  let s: AdapterSession | undefined;
  await run(
    'handshake',
    'starts, answers the handshake, declares kind and required capabilities',
    async () => {
      s = await AdapterSession.open(base);
    },
  );
  const hs = s?.handshake;
  const have = s as AdapterSession | undefined;
  const needSession = (): AdapterSession => have ?? skip('no working handshake');

  await run(
    'capabilities',
    `declares ${REQUIRED_OPS[o.kind].join(', ')}; any extra capability is namespaced ("vendor.feature")`,
    async () => {
      const h = needSession().handshake;
      const known = new Set([...REQUIRED_OPS[o.kind], ...OPTIONAL_OPS[o.kind]]);
      const odd = h.capabilities.filter((c) => !known.has(c) && !c.includes('.') && !c.includes(':'));
      must(
        odd.length === 0,
        `unknown capability name(s) ${odd.join(', ')}; namespace your own with a dot, e.g. "vendor.feature"`,
      );
    },
  );

  await run('unknown-op', 'answers an unknown operation with unsupported-op and keeps running', async () => {
    const x = needSession();
    for (const n of [1, 2]) {
      const r = await x.callRaw('no-such-op');
      must(!r.ok, `unknown operation #${n} was answered with ok:true`);
      if (!r.ok)
        must(
          r.error.code === 'unsupported-op',
          `unknown operation #${n}: code was "${r.error.code}", expected "unsupported-op"`,
        );
    }
  });

  await run(
    'error-envelope',
    'rejects a request with missing parameters as an error response, not a crash',
    async () => {
      const op = (
        {
          importer: 'import',
          'db-adapter': 'query',
          normaliser: 'normalise',
          driver: 'open',
          detector: 'detect',
        } as Partial<Record<AdapterKind, string>>
      )[o.kind];
      if (!op) skip('sink operations take no required input');
      const x = needSession();
      const r = await x.callRaw(op as string, {});
      must(!r.ok, 'a request with empty params was accepted');
      if (!r.ok) {
        must(r.error.message.length > 0, 'error.message is empty');
        must(
          ['invalid-request', 'invalid-input'].includes(r.error.code),
          `code was "${r.error.code}", expected invalid-request or invalid-input`,
        );
      }
      must(!x.hasExited, 'the adapter exited instead of answering');
    },
  );

  // 2. kind specific, on the same session
  if (o.kind === 'importer') await importerChecks(o, run, needSession);
  else if (o.kind === 'db-adapter') await dbChecks(o, run, needSession);
  else if (o.kind === 'sink') await sinkChecks(o, run, needSession);
  else if (o.kind === 'detector') await detectorChecks(o, run, needSession);
  else if (o.kind === 'normaliser') await normaliserChecks(o, run, needSession);
  else if (o.kind === 'driver') await driverChecks(run, needSession);
  else checks.push({ id: 'kind', title: `no checks for kind ${o.kind as string}`, status: 'fail' });

  let ended = false;
  await run('exits-on-eof', 'exits by itself when stdin closes (within 2 s)', async () => {
    const x = needSession();
    ended = true;
    must(await x.close(), 'still running 2 s after stdin closed; it must exit on EOF');
  });
  if (have && !ended) await have.close();

  // 3. a session that offers an unknown protocol version
  await run(
    'protocol-version',
    'refuses a protocol version it does not speak (unsupported-protocol)',
    async () => {
      const x = AdapterSession.start({ ...base, protocols: ['rwa.adapter/99'] });
      try {
        const r = await x.callRaw('handshake', {
          protocols: ['rwa.adapter/99'],
          client: { name: 'rwa-conformance', version: '0' },
        });
        must(!r.ok, `accepted a handshake that only offered rwa.adapter/99`);
        if (!r.ok)
          must(
            r.error.code === 'unsupported-protocol',
            `code was "${r.error.code}", expected "unsupported-protocol"`,
          );
      } finally {
        await x.close();
      }
    },
  );

  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    skip: checks.filter((c) => c.status === 'skip').length,
  };
  return {
    schema: CONFORMANCE_SCHEMA,
    kind: o.kind,
    command: o.command,
    adapter: hs ? { name: hs.name, version: hs.version, capabilities: hs.capabilities } : undefined,
    checks,
    summary,
    verdict: summary.fail === 0 && hs ? 'pass' : 'fail',
  };
}

type Run = (id: string, title: string, f: () => Promise<void>) => Promise<void>;

async function importerChecks(o: ConformanceOptions, run: Run, sess: () => AdapterSession): Promise<void> {
  const params = (source: string) => ({ source, root: o.cwd, options: o.options ?? {} });
  const importOnce = async (source: string) => {
    const r = await sess().call('import', params(source));
    const errs = validateDef(r, 'ImporterImportResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
    return r as { requests: Record<string, unknown>[] };
  };
  await run(
    'missing-source',
    'a source that does not exist is an error (not-found or invalid-input), not a crash',
    async () => {
      const r = await sess().callRaw('import', params('/nonexistent/rwa-conformance-source'));
      must(!r.ok, 'a missing source was imported as if it existed');
      if (!r.ok)
        must(
          ['not-found', 'invalid-input'].includes(r.error.code),
          `code was "${r.error.code}", expected not-found or invalid-input`,
        );
    },
  );
  await run(
    'import-valid',
    'the import result matches the schema; paths start with "/" or "?" (no base URL)',
    async () => {
      if (!o.source) skip("no --source given: pass a sample file or folder in the importer's own format");
      const r = await importOnce(o.source as string);
      must(r.requests.length > 0, 'the sample produced no requests');
      for (const [i, q] of r.requests.entries()) {
        const p = String(q.path);
        must(
          !/^[a-z]+:\/\//i.test(p),
          `requests[${i}].path "${p}" contains a base URL; the base URL belongs to the side config`,
        );
      }
    },
  );
  await run('import-ids', 'ids, when given, are unique', async () => {
    if (!o.source) skip('no --source given');
    const r = await importOnce(o.source as string);
    const ids = r.requests.map((q) => q.id).filter((x): x is string => typeof x === 'string');
    must(new Set(ids).size === ids.length, 'duplicate ids in one import');
  });
  await run('import-deterministic', 'importing the same source twice gives identical output', async () => {
    if (!o.source) skip('no --source given');
    const a = await importOnce(o.source as string);
    const b = await importOnce(o.source as string);
    must(same(a, b), 'two imports of the same source differ');
  });
  await run('import-golden', 'output equals the golden requests', async () => {
    if (!o.source || o.golden === undefined) skip('needs --source and --golden');
    const a = await importOnce(o.source as string);
    must(same(a.requests, o.golden), 'requests differ from the golden file');
  });
}

const PROBE = "SELECT 1 AS one, 'héllo ✓' AS text, NULL AS nullable";

async function dbChecks(o: ConformanceOptions, run: Run, sess: () => AdapterSession): Promise<void> {
  const q = async (sql: string) => {
    const r = await sess().call('query', { sql, readOnly: true, options: o.options ?? {} });
    const errs = validateDef(r, 'DbQueryResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
    return (r as { rows: Record<string, unknown>[] }).rows;
  };
  await run(
    'rows-shape',
    'SELECT returns an array of row objects (needs a reachable database: pass --options)',
    async () => {
      const rows = await q(PROBE);
      must(rows.length === 1, `expected 1 row, got ${rows.length}`);
      must(String(rows[0].one) === '1', `one = ${JSON.stringify(rows[0].one)}, expected 1`);
    },
  );
  await run('null-preserved', 'SQL NULL is JSON null (not "", "NULL" or missing)', async () => {
    const rows = await q(PROBE);
    must(rows[0]?.nullable === null, `nullable = ${JSON.stringify(rows[0]?.nullable)}, expected null`);
  });
  await run('unicode-intact', 'non-ASCII text survives', async () => {
    const rows = await q(PROBE);
    must(rows[0]?.text === 'héllo ✓', `text = ${JSON.stringify(rows[0]?.text)}`);
  });
  await run('empty-result', 'a query with no rows returns rows: []', async () => {
    const rows = await q('SELECT 1 AS one FROM (SELECT 1 AS x) t WHERE 1 = 0');
    must(rows.length === 0, `expected no rows, got ${rows.length}`);
  });
  await run(
    'read-only-guard',
    'refuses writes and multiple statements itself (read-only), even though rwa filters them first',
    async () => {
      for (const sql of ['DELETE FROM rwa_conformance_probe', 'SELECT 1; DROP TABLE rwa_conformance_probe']) {
        const r = await sess().callRaw('query', { sql, readOnly: true, options: o.options ?? {} });
        must(!r.ok, `accepted: ${sql}`);
        if (!r.ok)
          must(
            ['read-only', 'invalid-input'].includes(r.error.code),
            `"${sql}": code was "${r.error.code}", expected read-only or invalid-input`,
          );
      }
    },
  );
  await run(
    'sql-error',
    'a SQL error is an error response (failed) and the adapter keeps serving',
    async () => {
      const r = await sess().callRaw('query', {
        sql: 'SELECT * FROM rwa_conformance_no_such_table',
        readOnly: true,
        options: o.options ?? {},
      });
      must(!r.ok, 'a query on a missing table returned ok');
      must((await q(PROBE)).length === 1, 'the adapter stopped answering after a SQL error');
    },
  );
  await run('golden-queries', 'every query of --queries returns exactly its rows', async () => {
    if (!o.queries?.length) skip('no --queries file given (a seeded database and [{"sql","rows"}] list)');
    for (const g of o.queries ?? []) must(same(await q(g.sql), g.rows), `rows differ for: ${g.sql}`);
  });
}

async function sinkChecks(o: ConformanceOptions, run: Run, sess: () => AdapterSession): Promise<void> {
  let started = false;
  await run('start-env', 'start returns env variables; names start with RWA_', async () => {
    const r = await sess().call('start', { host: '127.0.0.1', options: o.options ?? {} });
    const errs = validateDef(r, 'SinkStartResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
    started = true;
    for (const k of Object.keys((r as { env: object }).env))
      must(k.startsWith('RWA_'), `env name "${k}" must start with RWA_`);
  });
  await run('drain-empty', 'right after start there is nothing to drain', async () => {
    if (!started) skip('start failed');
    const r = await sess().call('drain');
    must(validateDef(r, 'SinkDrainResult').length === 0, 'invalid drain result');
    must((r as { events: unknown[] }).events.length === 0, 'events present before anything happened');
  });
  await run(
    'selftest-drain',
    'selftest produces events, drain returns them once and then forgets them',
    async () => {
      if (!started) skip('start failed');
      if (!sess().handshake.capabilities.includes('selftest'))
        skip('no "selftest" capability: declare it so the kit can prove event capture and "drain forgets"');
      await sess().call('selftest');
      const a = (await sess().call('drain')) as { events: unknown[] };
      must(validateDef(a, 'SinkDrainResult').length === 0, 'invalid drain result');
      must(a.events.length > 0, 'selftest produced no event');
      const b = (await sess().call('drain')) as { events: unknown[] };
      must(b.events.length === 0, 'drain returned the same events again; drain must forget what it returned');
    },
  );
  await run('stop', 'stop answers ok', async () => {
    if (!started) skip('start failed');
    await sess().call('stop');
  });
}

/** Every file under `dir` with its size and mtime: a detector must leave the folder exactly as it was. */
function snapshot(dir: string): string {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const st = fs.lstatSync(p);
        out.push(`${path.relative(dir, p)}:${st.size}:${st.mtimeMs}`);
      }
    }
  };
  walk(dir);
  return out.join('\n');
}

async function detectorChecks(o: ConformanceOptions, run: Run, sess: () => AdapterSession): Promise<void> {
  const detectOnce = async (root: string) => {
    const r = await sess().call('detect', { root, options: o.options ?? {} });
    const errs = validateDef(r, 'DetectorDetectResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
    return (r as { stacks: { dir: string; frameworkId: string; evidence: { file: string }[] }[] }).stacks;
  };
  const source = o.source ? path.resolve(o.cwd, o.source) : undefined;
  await run(
    'missing-root',
    'a root that does not exist is an error (not-found or invalid-input), not a crash',
    async () => {
      const r = await sess().callRaw('detect', { root: '/nonexistent/rwa-conformance-root' });
      must(!r.ok, 'a missing folder was scanned as if it existed');
      if (!r.ok)
        must(
          ['not-found', 'invalid-input'].includes(r.error.code),
          `code was "${r.error.code}", expected not-found or invalid-input`,
        );
    },
  );
  await run(
    'detect-valid',
    'stacks match the schema; dirs stay inside the root; evidence files exist',
    async () => {
      if (!source) skip('no --source given: pass a sample project folder the detector recognises');
      const stacks = await detectOnce(source as string);
      must(stacks.length > 0, 'the sample produced no stack');
      for (const [i, s] of stacks.entries()) {
        const dir = path.posix.normalize(s.dir);
        must(
          !dir.startsWith('..') && !path.posix.isAbsolute(dir),
          `stacks[${i}].dir "${s.dir}" leaves the root`,
        );
        for (const e of s.evidence)
          must(
            fs.existsSync(path.join(source as string, dir, e.file)),
            `stacks[${i}] evidence "${e.file}" does not exist (paths are relative to the stack's dir)`,
          );
      }
    },
  );
  await run(
    'read-only',
    'the sample folder is unchanged after detection (no file written or touched)',
    async () => {
      if (!source) skip('no --source given');
      const before = snapshot(source as string);
      await detectOnce(source as string);
      must(snapshot(source as string) === before, 'the detector changed files in the scanned folder');
    },
  );
  await run('detect-deterministic', 'detecting the same folder twice gives identical output', async () => {
    if (!source) skip('no --source given');
    must(same(await detectOnce(source as string), await detectOnce(source as string)), 'two runs differ');
  });
  await run('detect-golden', 'the stacks found equal the golden [{dir, frameworkId}]', async () => {
    if (!source || o.golden === undefined) skip('needs --source and --golden');
    const got = (await detectOnce(source as string))
      .map((s) => ({ dir: path.posix.normalize(s.dir), frameworkId: s.frameworkId }))
      .sort((a, b) => a.dir.localeCompare(b.dir) || a.frameworkId.localeCompare(b.frameworkId));
    const want = [...(o.golden as { dir: string; frameworkId: string }[])].sort(
      (a, b) => a.dir.localeCompare(b.dir) || a.frameworkId.localeCompare(b.frameworkId),
    );
    must(same(got, want), `got ${JSON.stringify(got)}`);
  });
}

interface NormItem {
  kind: 'json' | 'text';
  value: unknown;
}

/** Plainly different bodies: no sane normaliser may make these equal (a rule that masks everything hides every bug). */
const DIFFERENT: [NormItem, NormItem][] = [
  [
    { kind: 'json', value: { name: 'alice', role: 'admin', tags: ['a', 'b'] } },
    { kind: 'json', value: { name: 'bob', role: 'viewer', tags: ['c'] } },
  ],
  [
    { kind: 'text', value: 'status: ready' },
    { kind: 'text', value: 'status: broken' },
  ],
];

const SAMPLES: NormItem[] = [
  {
    kind: 'json',
    value: { name: 'alice', count: 3, ok: true, none: null, list: [1, 2, 3], nested: { a: 'b' } },
  },
  { kind: 'json', value: [] },
  { kind: 'json', value: 'a bare string' },
  { kind: 'text', value: 'plain text body' },
  { kind: 'text', value: '' },
];

async function normaliserChecks(o: ConformanceOptions, run: Run, sess: () => AdapterSession): Promise<void> {
  const call = async (items: NormItem[]): Promise<unknown[]> => {
    const r = await sess().call('normalise', { items, options: o.options ?? {} });
    const errs = validateDef(r, 'NormaliserNormaliseResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
    const out = (r as { items: { value: unknown }[] }).items;
    must(
      out.length === items.length,
      `sent ${items.length} item(s), got ${out.length} back: answer every item, in the same order`,
    );
    for (const [i, it] of items.entries())
      if (it.kind === 'text')
        must(
          typeof out[i].value === 'string',
          `items[${i}] was text and came back as ${typeof out[i].value}`,
        );
    return out.map((x) => x.value);
  };
  const again = (items: NormItem[], values: unknown[]): NormItem[] =>
    items.map((it, i) => ({ kind: it.kind, value: values[i] }));

  await run('empty-batch', 'an empty list of items is answered with an empty list', async () => {
    must((await call([])).length === 0, 'expected no items back');
  });
  await run(
    'answers-in-order',
    'one answer per item, in the same order; text stays a string; null, [] and a bare string are accepted',
    async () => {
      await call(SAMPLES);
    },
  );
  await run('deterministic', 'the same input gives the same output (twice)', async () => {
    must(
      same(await call(SAMPLES), await call(SAMPLES)),
      'two calls with the same items answered differently',
    );
  });
  await run(
    'idempotent',
    'normalising an already normalised value changes nothing (the report may normalise twice)',
    async () => {
      const once = await call(SAMPLES);
      must(same(await call(again(SAMPLES, once)), once), 'normalising the output again changed it');
    },
  );
  await run(
    'still-differs',
    'two plainly different bodies are still different afterwards (a rule that hides everything proves nothing)',
    async () => {
      for (const [a, b] of DIFFERENT) {
        const [na, nb] = await call([a, b]);
        must(!same(na, nb), `${JSON.stringify(a.value)} and ${JSON.stringify(b.value)} became identical`);
      }
    },
  );
  let source: NormItem[] | undefined;
  await run('source-valid', '--source is a list of { kind, value } items', async () => {
    if (!o.source) skip('no --source given: pass a JSON file with a list of items to normalise');
    try {
      source = JSON.parse(fs.readFileSync(o.source as string, 'utf8')) as NormItem[];
    } catch (e) {
      throw new Error(`cannot read --source: ${(e as Error).message}`);
    }
    must(Array.isArray(source) && source.length > 0, '--source must be a non-empty JSON array');
    for (const [i, it] of (source as NormItem[]).entries())
      must(
        validateDef(it, 'NormaliserItem').length === 0,
        `--source[${i}] is not a valid item: ${validateDef(it, 'NormaliserItem')[0]}`,
      );
  });
  await run('golden', 'the values of --golden are exactly what each --source item becomes', async () => {
    if (!source || !Array.isArray(o.golden)) skip('needs --source and --golden (a list of expected values)');
    const got = await call(source as NormItem[]);
    must(same(got, o.golden), 'the normalised values differ from the golden file');
    must(
      same(await call(again(source as NormItem[], got)), got),
      'the golden values are not stable: normalising them again changes them',
    );
  });
}

async function driverChecks(run: Run, sess: () => AdapterSession): Promise<void> {
  await run('doctor', 'doctor answers ok:true with a list of checks', async () => {
    const r = await sess().call('doctor', {});
    const errs = validateDef(r, 'DriverDoctorResult');
    must(errs.length === 0, `invalid result: ${errs[0]}`);
  });
  await run('capture-bundle', 'capture bundle matches the conformance screen', async () => {
    skip('driver fixtures arrive with the app runner unification; protocol checks only for now');
  });
}

export function formatConformanceTable(r: ConformanceReport): string {
  const w = Math.max(...r.checks.map((c) => c.id.length));
  const mark = { pass: 'PASS', fail: 'FAIL', skip: 'skip' } as const;
  const lines = [
    `${r.kind} adapter: ${r.command}`,
    r.adapter
      ? `adapter ${r.adapter.name} ${r.adapter.version} (${ADAPTER_PROTOCOL}), capabilities: ${r.adapter.capabilities.join(', ')}`
      : 'no handshake',
    '',
    ...r.checks.map(
      (c) => `  ${mark[c.status]}  ${c.id.padEnd(w)}  ${c.title}${c.detail ? `\n        ${c.detail}` : ''}`,
    ),
    '',
    `${r.summary.pass} passed, ${r.summary.fail} failed, ${r.summary.skip} skipped: ${r.verdict.toUpperCase()}`,
  ];
  return lines.join('\n');
}
