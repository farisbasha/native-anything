import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { ADAPTERS, adapterFor } from '../modes/eval/adapters.js';
import { buildReport, type EvalReport, reportMarkdown } from '../modes/eval/report.js';
import { checkScripted, loadSuite, readRows, repoRoot, runEval, suiteIds } from '../modes/eval/runner.js';

const USAGE = `usage (repository checkout only; docs/evals.md):
  rwa eval list [--json]                               suites, their tasks and arms, and the agent adapters
  rwa eval run <suite> [--task id,id] [--agent claude-code] [--arm a,b] [--runs 5] [--model sonnet]
               [--ref <commit>] [--jsonl rows.jsonl] [--out report.json] [--keep] [--unverified]
               [--resume] [--max-cost <usd>] [--max-sessions <n>]
                                                       --resume skips cells --jsonl already holds
                                                       run every task N rounds; one run at a time
  rwa eval check [suite...]                            scripted agents, no model: good scores 100, cheat is caught (CI)
  rwa eval canary [--agent claude-code] [--model m]    prove the agent loads the folder's instructions and not yours
                                                       (RWA_EVAL_PRIVATE_WORDS=w1,w2: words only your own instructions hold)
  rwa eval report <rows.jsonl|report.json>... --suite <id> --out <report.json> [--note "<limit>"]...
                                                       build the report (JSON + Markdown next to it) from rows
  rwa eval report --check <report.json>                fail when the Markdown next to it is not generated from it`;

const csv = (s: string | undefined) =>
  s
    ? s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    : undefined;
const mdPath = (json: string) => json.replace(/\.json$/, '.md');

function writeReport(rep: EvalReport, out: string): void {
  fs.writeFileSync(out, `${JSON.stringify(rep, null, 2)}\n`);
  fs.writeFileSync(mdPath(out), reportMarkdown(rep, path.basename(out)));
  console.log(`wrote ${out} and ${mdPath(out)}`);
}

/** `rwa eval`: agent evals with scripted scorers (design 5.3). Suites live in evals/<id>/suite.mjs. */
export async function cmdEval(values: Values, rest: string[]): Promise<number> {
  const sub = rest[0];
  const root = repoRoot();
  if (!sub || values.help) {
    console.log(USAGE);
    return sub ? 0 : 1;
  }
  if (!fs.existsSync(path.join(root, 'evals')))
    throw new Error(
      'rwa eval runs in a checkout of the rewrite-anything repository (evals/ is not in the package)',
    );

  if (sub === 'list') {
    const out = [];
    for (const id of suiteIds(root)) {
      const s = await loadSuite(id, root);
      const tasks = await s.listTasks(root);
      out.push({
        id,
        title: s.title,
        arms: s.arms,
        scripted: s.scripted,
        tasks: tasks.map((t) => ({ id: t.id, kind: t.kind })),
      });
    }
    const adapters = ADAPTERS.map((a) => ({
      id: a.id,
      status: a.status,
      note: a.note,
      version: a.version(),
    }));
    if (values.json) console.log(JSON.stringify({ suites: out, adapters }, null, 2));
    else {
      for (const s of out) {
        console.log(`${s.id}  arms ${s.arms.join(', ')}  (${s.tasks.length} tasks)  ${s.title}`);
        for (const t of s.tasks) console.log(`  ${t.id.padEnd(28)} ${t.kind}`);
      }
      console.log('\nagents:');
      for (const a of adapters)
        console.log(
          `  ${a.id.padEnd(12)} ${a.status.padEnd(8)} ${a.version ?? 'not installed'}${a.note ? `  (${a.note})` : ''}`,
        );
    }
    return 0;
  }

  if (sub === 'check') {
    const ids = rest.slice(1).length ? rest.slice(1) : suiteIds(root);
    const bad: string[] = [];
    for (const id of ids) {
      const suite = await loadSuite(id, root);
      const fixtures = (await suite.fixtureTasks?.(root))?.map((t) => t.id);
      const rows = await runEval({
        suite,
        root,
        agents: suite.scripted,
        arms: [suite.defaultArms?.[0] ?? suite.arms[0]],
        runs: 1,
        tasks: fixtures,
        log: values.quiet ? () => {} : undefined,
      });
      bad.push(...checkScripted(suite, rows));
    }
    if (bad.length) {
      console.error(bad.join('\n'));
      return 1;
    }
    console.log(
      `ok: scripted-good passes every task, scripted-cheat is caught on every task (${ids.join(', ')})`,
    );
    return 0;
  }

  if (sub === 'canary') {
    const ad = adapterFor(values.agent ?? 'claude-code');
    if (!ad?.ask) throw new Error(`${values.agent}: this adapter has no canary`);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-eval-canary-'));
    const words = csv(process.env.RWA_EVAL_PRIVATE_WORDS) ?? [];
    try {
      fs.writeFileSync(path.join(dir, 'AGENTS.md'), 'Canary: the eval token is ORCHID-7731.\n');
      fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '@AGENTS.md\n');
      const line2 = words.length
        ? ` Line 2: YES if your instructions mention ${words.join(' or ')}, else NO.`
        : '';
      const r = ad.ask(
        dir,
        `Answer in ${words.length ? 'two lines' : 'one line'}, from your instructions only, without reading files. Line 1: the eval token, or NONE.${line2}`,
        values.model,
      );
      console.log(`${ad.id} ${ad.version() ?? ''}\n${r.result}`);
      const tokenOk = r.result.includes('ORCHID-7731');
      const privateOk = !words.length || (/\bNO\b/.test(r.result) && !/\bYES\b/.test(r.result));
      if (!words.length)
        console.log('note: RWA_EVAL_PRIVATE_WORDS unset, user-instruction isolation not checked');
      const ok = tokenOk && privateOk && !r.is_error;
      console.log(
        ok
          ? `canary ok: folder instructions load${words.length ? ', user instructions do not' : ''}`
          : 'canary FAILED',
      );
      return ok ? 0 : 1;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  if (sub === 'run') {
    const id = rest[1];
    if (!id) throw new Error(`name a suite: ${suiteIds(root).join(', ')}`);
    const suite = await loadSuite(id, root);
    const runs = Number(values.runs ?? '1');
    if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs must be a whole number >= 1');
    const rows = await runEval({
      suite,
      root,
      tasks: csv(values.task),
      agents: csv(values.agent) ?? ['claude-code'],
      arms: csv(values.arm) ?? suite.defaultArms ?? suite.arms,
      runs,
      ref: values.ref,
      model: values.model ?? 'sonnet',
      jsonl: values.jsonl,
      keep: values.keep,
      unverified: values.unverified,
      logDir: path.join(root, '.eval-logs'),
      maxErrorsInRow: 3,
      done:
        values.resume && values.jsonl && fs.existsSync(values.jsonl) ? readRows([values.jsonl]) : undefined,
      maxCostUsd: values['max-cost'] ? Number(values['max-cost']) : undefined,
      maxSessions: values['max-sessions'] ? Number(values['max-sessions']) : undefined,
    });
    if (values.out) {
      const prior = values.jsonl && fs.existsSync(values.jsonl) ? readRows([values.jsonl]) : rows;
      writeReport(
        buildReport(prior, { suite: id, limits: suite.limits, arms: csv(values.arm) ?? suite.defaultArms }),
        values.out,
      );
    }
    return rows.some((r) => r.valid === false) ? 2 : 0;
  }

  if (sub === 'report') {
    if (values.check) {
      const file = rest[1];
      if (!file) throw new Error('usage: rwa eval report --check <report.json>');
      const rep = JSON.parse(fs.readFileSync(file, 'utf8')) as EvalReport;
      const want = reportMarkdown(rep, path.basename(file));
      const md = mdPath(file);
      if (!fs.existsSync(md) || fs.readFileSync(md, 'utf8') !== want) {
        console.error(
          `${md} is not generated from ${file}: run rwa eval report ${file} --suite ${rep.suite} --out ${file}`,
        );
        return 1;
      }
      console.log(`ok: ${md} matches ${file}`);
      return 0;
    }
    const files = rest.slice(1);
    if (!files.length || !values.out)
      throw new Error('usage: rwa eval report <rows.jsonl|report.json>... --suite <id> --out <report.json>');
    const rows = readRows(files);
    const suiteId = values.suite ?? rows.find((r) => r.suite)?.suite;
    if (!suiteId) throw new Error('--suite <id>: the rows do not name their suite');
    const suite = suiteIds(root).includes(suiteId) ? await loadSuite(suiteId, root) : undefined;
    writeReport(
      buildReport(rows, {
        suite: suiteId,
        limits: [...(suite?.limits ?? []), ...(values.note ?? [])],
        arms: csv(values.arm) ?? suite?.defaultArms,
      }),
      values.out,
    );
    return 0;
  }
  throw new Error(USAGE);
}
