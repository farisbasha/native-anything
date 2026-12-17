import fs from 'node:fs';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { c } from '../core/util/log.js';
import {
  applyNotes,
  compareReports,
  mergeShards,
  type Notes,
  portOf,
  reportProblems,
  runMutation,
} from '../modes/trust/mutate/engine.js';
import { brief, planMutants } from '../modes/trust/mutate/plan.js';
import { renderMutants } from '../modes/trust/mutate/render.js';
import type { MutateReport } from '../modes/trust/mutate/types.js';

const USAGE = `usage (repository checkout only; docs/trust-source-mutants.md):
  rwa trust mutate <pack> [--dry-run] [--only op,op] [--per-operator 3] [--limit N]
                          [--prove-args="--no-probes --noise-runs 0"] [--work dir] [--resume] [--batch N] [--keep]
                          [--shard i/n] [--out docs/trust] [--compare docs/trust/source-mutants-<pack>.json] [--json]
                                          plant realistic porting mistakes in the port's SOURCE, one per run, in a temp copy,
                                          run the pack's own proof on each and record caught or missed
  rwa trust merge <pack> <shard.json>...  join the shard reports of one pack (--shard i/n runs) into its report
  rwa trust render [--out docs/trust]     rewrite docs/trust/source-mutants.md from the committed per-pack JSON files
  rwa trust check [--dir docs/trust]      fail when a committed report has a miss without a reason, or a stale Markdown`;

const csv = (s?: string) =>
  s
    ?.split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const root = () => path.resolve(import.meta.dirname, '../..', '..');
const reportFile = (dir: string, pack: string) => path.join(dir, `source-mutants-${pack}.json`);
const notesFile = (dir: string) => path.join(dir, 'source-mutants-notes.json');

function readNotes(dir: string): Notes {
  const f = notesFile(dir);
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as Notes) : {};
}

export function readReports(dir: string): MutateReport[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^source-mutants-.+\.json$/.test(f) && f !== 'source-mutants-notes.json')
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as MutateReport);
}

function table(r: MutateReport): string {
  return r.mutants
    .map(
      (m) =>
        `  ${m.outcome === 'caught' ? c.green('caught   ') : m.outcome === 'missed' ? c.red('MISSED   ') : c.dim('stillborn')} ${m.id.padEnd(28)} ${m.file}:${m.line}  ${brief(m.before, 40)} -> ${brief(m.after, 40)}`,
    )
    .join('\n');
}

/** `rwa trust`: trust evidence beyond the self-test. `mutate` plants mistakes in a port's source and runs its proof. */
export async function cmdTrust(values: Values, rest: string[]): Promise<number> {
  const sub = rest[0];
  if (!sub || values.help) {
    console.log(USAGE);
    return sub ? 0 : 1;
  }
  const repo = root();
  if (!fs.existsSync(path.join(repo, 'packs')))
    throw new Error(
      'rwa trust runs in a checkout of the rewrite-anything repository (packs/ is not in the package)',
    );
  const outDir = path.resolve(values.out ?? path.join(repo, 'docs', 'trust'));

  if (sub === 'render' || sub === 'check') {
    const dir = path.resolve(values.dir ?? values.out ?? path.join(repo, 'docs', 'trust'));
    const reports = readReports(dir);
    const notes = readNotes(dir);
    const rewritten: MutateReport[] = [];
    for (const r of reports) {
      const before = JSON.stringify(r);
      for (const m of r.mutants) {
        m.why = undefined;
        applyNotes(m, r.pack, notes, m.observable);
        if (!m.why) delete m.why;
      }
      if (sub === 'render' && JSON.stringify(r) !== before) rewritten.push(r);
    }
    for (const r of rewritten) fs.writeFileSync(reportFile(dir, r.pack), `${JSON.stringify(r, null, 2)}\n`);
    const md = renderMutants(reports);
    const mdFile = path.join(dir, 'source-mutants.md');
    if (sub === 'render') {
      fs.writeFileSync(mdFile, md);
      console.log(`wrote ${mdFile}`);
      return 0;
    }
    const problems = reports.flatMap(reportProblems);
    if (!fs.existsSync(mdFile) || fs.readFileSync(mdFile, 'utf8') !== md)
      problems.push(`${mdFile} is not generated from the JSON files (run rwa trust render)`);
    for (const p of problems) console.error(c.red(p));
    if (!problems.length) console.log(`source mutants: ${reports.length} report(s) consistent`);
    return problems.length ? 2 : 0;
  }

  if (sub === 'merge') {
    const [, mpack, ...files] = rest;
    if (!mpack || !files.length)
      throw new Error('usage: rwa trust merge <pack> <shard.json>... [--out docs/trust]');
    const { family, portDir } = portOf(repo, mpack);
    const order = planMutants(portDir, { family, pack: mpack }).map((m) => m.id);
    const merged = mergeShards(
      files.map((f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')) as MutateReport),
      order,
    );
    for (const m of merged.mutants) applyNotes(m, mpack, readNotes(outDir), m.observable);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(reportFile(outDir, mpack), `${JSON.stringify(merged, null, 2)}\n`);
    fs.writeFileSync(path.join(outDir, 'source-mutants.md'), renderMutants(readReports(outDir)));
    console.log(
      `merged ${files.length} shard(s): ${merged.summary.caught}/${merged.summary.judged} caught; wrote ${reportFile(outDir, mpack)}`,
    );
    return 0;
  }

  if (sub !== 'mutate') throw new Error(`unknown trust command "${sub}"\n${USAGE}`);
  const pack = rest[1];
  if (!pack) throw new Error(`usage: rwa trust mutate <pack> ...\n${USAGE}`);
  const perOperator = values['per-operator'] ? Number(values['per-operator']) : undefined;
  const limit = values.limit ? Number(values.limit) : undefined;
  if ((perOperator !== undefined && !(perOperator >= 1)) || (limit !== undefined && !(limit >= 1)))
    throw new Error('--per-operator and --limit must be whole numbers >= 1');
  const only = csv(values.only);
  const committed =
    values.compare && fs.existsSync(path.resolve(values.compare))
      ? (JSON.parse(fs.readFileSync(path.resolve(values.compare), 'utf8')) as MutateReport)
      : undefined;
  if (values.compare && !committed) throw new Error(`${values.compare} does not exist`);

  if (values['dry-run']) {
    const { family, portDir } = portOf(repo, pack);
    const plan = planMutants(portDir, { family, pack, perOperator, only, limit });
    if (values.json) console.log(JSON.stringify(plan, null, 2));
    else
      for (const m of plan)
        console.log(
          `${m.id.padEnd(28)} ${m.file}:${m.line}  ${brief(m.before, 50)} -> ${brief(m.after, 50)}`,
        );
    if (!values.json) console.log(`${plan.length} mutants planned for ${pack}`);
    if (committed) {
      const problems = compareReports(plan, committed);
      for (const p of problems) console.error(c.red(p));
      if (!problems.length) console.log(c.green(`the plan matches ${values.compare}`));
      return problems.length ? 2 : 0;
    }
    return 0;
  }

  const notes = readNotes(outDir);
  const report = runMutation({
    root: repo,
    pack,
    perOperator,
    only,
    limit,
    proofArgs: values['prove-args']?.split(/\s+/).filter(Boolean),
    work: values.work ? path.resolve(values.work) : undefined,
    resume: values.resume,
    batch: values.batch ? Number(values.batch) : undefined,
    shard: values.shard,
    keep: values.keep,
    notes,
  });
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(table(report));
    console.log(
      `\n${pack}: ${report.summary.caught}/${report.summary.judged} mutants caught (${report.summary.catchRate}%), ${report.summary.missed} missed, ${report.summary.stillborn} stillborn`,
    );
  }
  let code = 0;
  if (committed) {
    const problems = compareReports(report.mutants, committed);
    for (const p of problems) console.error(c.red(p));
    if (!problems.length) console.log(c.green(`outcomes match ${values.compare}`));
    else code = 2;
  }
  if (values.out && values.shard) {
    fs.mkdirSync(outDir, { recursive: true });
    const f = path.join(outDir, `mutants-shard-${pack}-${values.shard.replace('/', 'of')}.json`);
    fs.writeFileSync(f, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`wrote ${f} (a shard: join them with rwa trust merge ${pack} <files>)`);
  } else if (values.out && !only) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(reportFile(outDir, pack), `${JSON.stringify(report, null, 2)}\n`);
    fs.writeFileSync(path.join(outDir, 'source-mutants.md'), renderMutants(readReports(outDir)));
    console.log(`wrote ${reportFile(outDir, pack)} and source-mutants.md`);
    const bad = reportProblems(report);
    for (const p of bad) console.error(c.yellow(p));
  }
  return code;
}
