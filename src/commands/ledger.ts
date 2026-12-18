import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { addEntry } from '../core/ledger/add.js';
import { LEDGER_BRANCH, LEDGER_REPO, loadLedger, resolveLedgerDir } from '../core/ledger/ledger.js';
import { c } from '../core/util/log.js';

const USAGE = `usage: rwa ledger pull [--dir <folder>]
       rwa ledger list [--ledger <dir>] [--json]
       rwa ledger show <pack> [--ledger <dir>]
       rwa ledger verify [--ledger <dir>] [--attest]
       rwa ledger add --artifact <dir> --ledger <dir> --run-id <id> --run-url <url> --event <name> [--main-ref origin/main]
                 [--cancelled-by <login>]   a person cancelled the run (prove-publish.yml reads it from the run)`;

function need(v: string | undefined, name: string): string {
  if (!v) throw new Error(`--${name} is required\n${USAGE}`);
  return v;
}

/** `rwa ledger pull`: export the `proofs` branch of origin into ./proofs (git-ignored). Read-only on the repository. */
function pull(values: Values): number {
  const dest = path.resolve(values.dir ?? 'proofs');
  const git = (...a: string[]) => spawnSync('git', a, { encoding: 'utf8' });
  const f = git('fetch', '--quiet', '--depth', '1', 'origin', LEDGER_BRANCH);
  if (f.status !== 0) {
    console.error(
      c.yellow(
        `no \`${LEDGER_BRANCH}\` branch could be fetched (${f.stderr.trim().split('\n')[0]}): the ledger is empty`,
      ),
    );
    return 1;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-ledger-'));
  try {
    const tar = spawnSync('sh', ['-c', `git archive FETCH_HEAD | tar -x -C "$1"`, 'sh', tmp], {
      encoding: 'utf8',
    });
    if (tar.status !== 0) throw new Error(`git archive failed: ${tar.stderr}`);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(tmp, dest, { recursive: true });
    // which ledger commit was exported: check-proofs prints it, so a result that changes without a code change names its ledger
    const sha = git('rev-parse', 'FETCH_HEAD').stdout.trim();
    if (sha) fs.writeFileSync(path.join(dest, '.commit'), `${sha}\n`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const l = loadLedger(dest);
  console.log(
    `${c.green('pulled')} ${l.entries.length} ledger entr${l.entries.length === 1 ? 'y' : 'ies'} into ${path.relative(process.cwd(), dest) || dest}`,
  );
  return 0;
}

function open(values: Values) {
  const dir = resolveLedgerDir(process.cwd(), values.ledger);
  if (!dir)
    throw new Error('no ledger folder: pass --ledger <dir>, set RWA_LEDGER, or run `rwa ledger pull`');
  return loadLedger(dir);
}

function list(values: Values): number {
  const l = open(values);
  if (values.json) {
    console.log(
      JSON.stringify(
        l.entries.map((e) => ({ key: e.key, counts: e.counts, problems: e.problems, ...e.meta })),
        null,
        2,
      ),
    );
    return 0;
  }
  for (const e of l.entries)
    console.log(
      `${e.counts ? c.green('ok  ') : c.red('BAD ')} ${e.key}  ${e.meta.kind}  ${e.meta.result}  ${e.meta.provenance}${e.counts ? '' : `  (${e.problems[0]})`}`,
    );
  for (const s of l.skipped) console.log(`${c.yellow('skip')} ${s.key}  ${s.reason}`);
  console.log(`${l.entries.length} entr${l.entries.length === 1 ? 'y' : 'ies'}`);
  return 0;
}

function show(values: Values, rest: string[]): number {
  const id = need(rest[1], 'pack (rwa ledger show <pack>)');
  const l = open(values);
  const es = l.forPack(id);
  if (es.length === 0) {
    console.log(`no ledger entry for ${id}`);
    return 1;
  }
  for (const e of es) {
    const m = e.meta;
    console.log(
      `${e.key}\n  ${m.kind} ${m.result} (${m.provenance}), run ${m.run.url}\n  judge ${m.judge.sha.slice(0, 10)}, port ${(m.port.tree ?? m.port.sha ?? '-').slice(0, 10)}, waivers ${m.waivers ?? '-'}\n  stack ${m.stack.map((s) => `${s.id} ${s.version}`).join(', ') || '-'}${e.counts ? '' : `\n  does not count: ${e.problems.join('; ')}`}`,
    );
  }
  return 0;
}

/** Hash integrity of every entry; with --attest also `gh attestation verify` on each attested report. */
function verify(values: Values): number {
  const l = open(values);
  let bad = 0;
  for (const e of l.entries) {
    if (!e.counts) {
      console.error(`${c.red('FAIL')} ${e.key}: ${e.problems.join('; ')}`);
      bad++;
      continue;
    }
    if (values.attest && e.meta.provenance === 'attested') {
      const r = spawnSync(
        'gh',
        ['attestation', 'verify', path.join(e.dir, e.meta.report.file), '--repo', LEDGER_REPO],
        {
          encoding: 'utf8',
        },
      );
      if (r.status !== 0) {
        console.error(
          `${c.red('FAIL')} ${e.key}: attestation did not verify: ${(r.stderr || r.stdout).trim().split('\n')[0]}`,
        );
        bad++;
        continue;
      }
    }
    console.log(
      `${c.green('ok  ')} ${e.key}${values.attest && e.meta.provenance === 'attested' ? ' (attestation verified)' : ''}`,
    );
  }
  for (const s of l.skipped) {
    console.error(`${c.red('FAIL')} ${s.key}: ${s.reason}`);
    bad++;
  }
  return bad ? 1 : 0;
}

/** The publish workflow's step: one judge artifact in, one ledger entry out. Prints the report path to attest. */
function add(values: Values): number {
  const mainRef = values['main-ref'];
  const ref = mainRef ?? 'origin/main';
  const r = addEntry({
    artifactDir: path.resolve(need(values.artifact, 'artifact')),
    ledgerDir: path.resolve(need(values.ledger, 'ledger')),
    run: {
      id: need(values['run-id'], 'run-id'),
      url: need(values['run-url'], 'run-url'),
      workflow: values.workflow,
      attempt: values.attempt ? Number(values.attempt) : undefined,
    },
    event: need(values.event, 'event'),
    cancelledBy: values['cancelled-by'] || undefined,
    judgeOnMain: (sha) =>
      spawnSync('git', ['merge-base', '--is-ancestor', sha, ref], { stdio: 'ignore' }).status === 0,
  });
  console.log(
    JSON.stringify({
      report: r.reportPath,
      entry: `${r.meta.pack}/${r.folder}`,
      pack: r.meta.pack,
      kind: r.meta.kind,
      result: r.meta.result,
      pr: r.meta.port.pr ?? null,
    }),
  );
  return 0;
}

export function cmdLedger(values: Values, rest: string[]): number {
  switch (rest[0]) {
    case 'pull':
      return pull(values);
    case 'list':
      return list(values);
    case 'show':
      return show(values, rest);
    case 'verify':
      return verify(values);
    case 'add':
      return add(values);
    default:
      throw new Error(USAGE);
  }
}
