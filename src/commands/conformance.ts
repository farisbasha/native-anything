import fs from 'node:fs';
import path from 'node:path';

import { VERSION } from '../cli-help.js';
import type { Values } from '../cli-options.js';
import { formatConformanceTable, runAdapterConformance } from '../core/adapters/conformance.js';
import { ADAPTER_KINDS, type AdapterKind } from '../core/adapters/protocol.js';
import { c, info } from '../core/util/log.js';
import {
  type ComparatorKit,
  type ConformanceResult,
  conformanceProblems,
  renderConformanceMarkdown,
  runConformance,
} from '../modes/app/comparators/kit.js';
import { KITS, kitIds } from '../modes/app/comparators/registry.js';

/** File name of the committed conformance table of a comparator. */
export const conformanceFile = (id: string) => `comparator-${id}.json`;

export function defaultFixture(): string {
  return path.resolve(import.meta.dirname, '../../../examples/streakly-swiftui/trust');
}

/**
 * Runs the conformance of the named comparators (default all) and compares with the committed tables.
 * `outDir` writes `comparator-<id>.json` and `.md`; `committedDir` is where committed tables are read from.
 */
export function conformanceRun(o: {
  ids?: string[];
  fixture: string;
  outDir?: string;
  committedDir?: string;
  json?: boolean;
  md?: boolean;
  /** One summary line per comparator instead of the full table (used by `rwa selftest`). */
  brief?: boolean;
}): number {
  const ids = o.ids?.length ? o.ids : kitIds();
  let bad = 0;
  for (const id of ids) {
    const entry = KITS.find((k) => k.id === id);
    if (!entry) throw new Error(`unknown comparator "${id}" (known: ${kitIds().join(', ')})`);
    const kit = entry.build(o.fixture) as ComparatorKit<unknown> | null;
    if (!kit) {
      info(c.yellow(`${id}: the fixture ${o.fixture} has nothing this comparator can use`));
      bad++;
      continue;
    }
    const result: ConformanceResult = runConformance(kit);
    const text = `${JSON.stringify(result, null, 2)}\n`;
    if (o.outDir) {
      fs.mkdirSync(path.resolve(o.outDir), { recursive: true });
      fs.writeFileSync(path.join(o.outDir, conformanceFile(id)), text);
      fs.writeFileSync(path.join(o.outDir, `comparator-${id}.md`), renderConformanceMarkdown(result));
    }
    if (o.brief) {
      info(
        `comparator ${id}: caught ${result.summary.caught}/${result.summary.plantedTrials} planted (${result.summary.catchRate}%), false alarms ${result.summary.falseAlarms}/${result.summary.benignTrials} benign + ${result.summary.cleanFalseAlarms}/${result.clean.length} clean`,
      );
    } else if (o.json) console.log(text);
    else if (o.md) process.stdout.write(renderConformanceMarkdown(result));
    else console.log(formatConformance(result));
    const committedFile = o.committedDir ? path.join(o.committedDir, conformanceFile(id)) : null;
    const committedText =
      committedFile && fs.existsSync(committedFile) ? fs.readFileSync(committedFile, 'utf8') : null;
    const problems = conformanceProblems(
      result,
      committedText ? (JSON.parse(committedText) as ConformanceResult) : null,
      committedText,
      text,
    );
    if (committedFile && committedText === null)
      problems.push(`${committedFile} does not exist (run rwa conformance ${id} --out <dir>)`);
    for (const p of problems) info(c.red(`conformance ${id}: ${p}`));
    bad += problems.length;
  }
  return bad ? 2 : 0;
}

export function formatConformance(r: ConformanceResult): string {
  const s = r.summary;
  const rows = [...r.planted, ...r.benign].map(
    (m) =>
      `  ${(m.sensitivity ? 'probe' : m.verdict).padEnd(14)} ${m.id.padEnd(30)} ${m.trials.filter((t) => t.outcome === 'caught' || t.outcome === 'ok').length}/${m.trials.length}`,
  );
  return [
    `comparator ${r.comparator.id}: ${r.comparator.description}`,
    ...rows,
    '',
    `planted defects caught: ${s.caught}/${s.plantedTrials} (${s.catchRate}%)`,
    `false alarms: ${s.falseAlarms}/${s.benignTrials} benign probes, ${s.cleanFalseAlarms}/${r.clean.length} clean inputs`,
  ].join('\n');
}

/** Joins the words after `--` into one shell command line (a single word is taken as the line itself). */
export function commandLine(words: string[]): string {
  if (words.length === 1) return words[0];
  return words.map((w) => (/^[\w@%+=:,./-]+$/.test(w) ? w : `'${w.replace(/'/g, `'\\''`)}'`)).join(' ');
}

const readJson = (f: string | undefined, what: string): unknown => {
  if (!f) return undefined;
  try {
    return JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));
  } catch (e) {
    throw new Error(`cannot read ${what} ${f}: ${(e as Error).message}`);
  }
};

/** `rwa conformance <importer|db-adapter|sink|normaliser|driver|detector> [--source f] [--golden f] [--options f] [--queries f] -- <command>` */
async function adapterConformance(values: Values, rest: string[]): Promise<number> {
  const kind = rest[0] as AdapterKind;
  const words = rest.slice(1);
  if (words.length === 0)
    throw new Error(`usage: rwa conformance ${kind} [options] -- <command that starts the adapter>`);
  const report = await runAdapterConformance({
    kind,
    command: commandLine(words),
    cwd: process.cwd(),
    source: values.source ? path.resolve(values.source) : undefined,
    golden: readJson(values.golden, 'golden file'),
    options: readJson(values.options, 'options file') as Record<string, unknown> | undefined,
    queries: readJson(values.queries, 'queries file') as { sql: string; rows: unknown[] }[] | undefined,
    clientVersion: VERSION,
  });
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else console.log(formatConformanceTable(report));
  return report.verdict === 'pass' ? 0 : 2;
}

export function cmdConformance(values: Values, rest: string[]): Promise<number> | number {
  if (ADAPTER_KINDS.includes(rest[0] as AdapterKind)) return adapterConformance(values, rest);
  const fixture = values.fixture ?? defaultFixture();
  if (!fs.existsSync(path.join(fixture, 'fixture.json')))
    throw new Error(
      `no fixture.json in ${fixture}; pass --fixture <dir> (the repo ships examples/streakly-swiftui/trust)`,
    );
  return conformanceRun({
    ids: rest,
    fixture,
    outDir: values.out,
    committedDir: values.compare,
    json: values.json,
    md: values.md,
  });
}
