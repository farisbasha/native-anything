/**
 * `rwa pr ready`: everything a pull request to this repository needs, for any contribution type. It names the type
 * from the changed paths, checks the scope against the type and the never-list, checks the generated files and the
 * changelog fragment, runs the type's must-pass commands and drafts the pull request body from the type's template.
 * `rwa pack ready` is the pack-only view of the same idea and stays.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { syncAgents } from '../../agents/sync.js';
import { c } from '../util/log.js';
import {
  type Classification,
  type ContribTypes,
  classify,
  fillCommand,
  isManual,
  loadTypes,
  templatePath,
} from './types.js';

export interface ReadyLine {
  ok: boolean;
  /** A failing blocking line makes the command exit non-zero. */
  blocking: boolean;
  label: string;
  fix?: string;
}

export interface CommandResult {
  command: string;
  /** `run` ran it; `manual` needs a value only the contributor knows; `skipped` because the scope is not clean. */
  state: 'pass' | 'fail' | 'manual' | 'skipped' | 'listed';
  tail?: string;
}

export interface PrReadyResult {
  base: string;
  type?: string;
  how: Classification['how'];
  files: string[];
  scope: ReadyLine[];
  generated: ReadyLine[];
  changelog: ReadyLine[];
  commands: CommandResult[];
  body: string;
  ready: boolean;
}

export interface PrReadyOptions {
  root: string;
  /** Changed files; when absent they come from git against `base`. */
  files?: string[];
  base?: string;
  type?: string;
  /** Run the must-pass commands (default true). */
  run?: boolean;
  /** `no-changelog: <reason>` for the body. */
  noChangelog?: string;
  /** Replace the command runner (tests). */
  exec?: (command: string, root: string) => { status: number; output: string };
  /** Replace the generated-file check (tests): the stale files. */
  stale?: (root: string) => string[];
  types?: ContribTypes;
}

const git = (root: string, args: string[]): string | undefined => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : undefined;
};

/** The default base: origin/main, else main. */
export function defaultBase(root: string): string {
  for (const ref of ['origin/main', 'main'])
    if (git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) !== undefined) return ref;
  return 'HEAD';
}

/** Files changed on the branch since it left `base`, plus uncommitted and untracked files. */
export function changedFiles(root: string, base: string): string[] {
  const out = new Set<string>();
  const committed = git(root, ['diff', '--name-only', `${base}...HEAD`]);
  if (committed === undefined) throw new Error(`git cannot compare with "${base}": pass --base <ref>`);
  for (const l of committed.split('\n')) if (l) out.add(l);
  for (const l of (git(root, ['status', '--porcelain', '--untracked-files=all']) ?? '').split('\n')) {
    if (!l.trim()) continue;
    const f = l.slice(3).split(' -> ').pop() as string;
    out.add(f.replace(/^"|"$/g, ''));
  }
  return [...out].sort();
}

function defaultExec(command: string, root: string): { status: number; output: string } {
  const cmd = command.replace(/(^|\s)rwa /g, `$1${JSON.stringify(process.execPath)} dist/src/cli.js `);
  const r = spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status ?? 1, output: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

const lastLines = (s: string, n = 3): string =>
  s
    .trim()
    .split('\n')
    .filter((l) => l.trim())
    .slice(-n)
    .join(' | ');

export function prReadiness(o: PrReadyOptions): PrReadyResult {
  const root = o.root;
  const t = o.types ?? loadTypes(root);
  const base = o.base ?? defaultBase(root);
  const files = o.files ?? changedFiles(root, base);
  const cls = classify(t, files, o.type);
  const type = cls.type;

  const scope: ReadyLine[] = [];
  if (!files.length)
    scope.push({
      ok: false,
      blocking: true,
      label: `no changes against ${base}`,
      fix: 'commit your change first',
    });
  else if (!type)
    scope.push({
      ok: false,
      blocking: true,
      label: 'no contribution type covers these files',
      fix: 'open an issue first, or name the type: rwa pr ready --type <id>',
    });
  else {
    const inside = cls.files.length - cls.outOfScope.length;
    scope.push({
      ok: cls.outOfScope.length === 0,
      blocking: cls.outOfScope.length > 0,
      label: `type ${type.id}: ${inside} of ${cls.files.length} changed file(s) in scope${
        cls.how === 'given' ? ' (type given with --type)' : ''
      }`,
    });
    if (type.talk_first)
      scope.push({
        ok: false,
        blocking: false,
        label:
          type.talk_first === true
            ? `${type.id} changes need an issue first: link it in the pull request`
            : `talk first ${type.talk_first}: link the issue in the pull request`,
      });
  }
  for (const s of cls.outOfScope)
    scope.push({ ok: false, blocking: true, label: `out-of-scope: ${s.reason}  ${s.file}`, fix: s.instead });

  const stale = (o.stale ?? ((r: string) => syncAgents(r, true).stale))(root);
  const generated: ReadyLine[] = [
    {
      ok: stale.length === 0,
      blocking: stale.length > 0,
      label: stale.length
        ? `generated files are stale or edited by hand (${stale.length}): ${stale.slice(0, 3).join(', ')}${stale.length > 3 ? ', ...' : ''}`
        : 'generated files (AGENTS.md, plugin, llms-full.txt, marked blocks) are up to date',
      fix: stale.length
        ? 'rwa agents sync   then commit what it wrote (edit the source, not the output)'
        : undefined,
    },
  ];

  const fragments = files.filter((f) => /^changes\/(?!README)[^/]+\.md$/i.test(f));
  const changelog: ReadyLine[] = [];
  if (type) {
    const need = type.changelog === 'required' && !o.noChangelog;
    changelog.push({
      ok: fragments.length > 0 || !need,
      blocking: need && fragments.length === 0,
      label: fragments.length
        ? `changelog fragment ${fragments.join(', ')}`
        : o.noChangelog
          ? `no-changelog: ${o.noChangelog}`
          : need
            ? 'no changelog fragment'
            : 'no changelog fragment (optional for this type)',
      fix:
        need && !fragments.length
          ? 'add changes/<slug>.md (see changes/README.md), or pass --no-changelog "<reason>" and keep that line in the pull request'
          : undefined,
    });
  }

  const commands: CommandResult[] = [];
  const blockedSoFar = [...scope, ...generated, ...changelog].some((l) => !l.ok && l.blocking);
  for (const raw of type?.must_pass ?? []) {
    const filled = fillCommand(raw, cls.captures);
    const command = filled ?? raw;
    if (filled === undefined || isManual(command)) {
      commands.push({ command, state: 'manual' });
      continue;
    }
    if (o.run === false) {
      commands.push({ command, state: 'listed' });
      continue;
    }
    if (blockedSoFar) {
      commands.push({ command, state: 'skipped' });
      continue;
    }
    const r = (o.exec ?? defaultExec)(command, root);
    commands.push({ command, state: r.status === 0 ? 'pass' : 'fail', tail: lastLines(r.output) });
  }

  const ready =
    [...scope, ...generated, ...changelog].every((l) => l.ok || !l.blocking) &&
    commands.every((x) => x.state !== 'fail' && x.state !== 'skipped');
  const result: PrReadyResult = {
    base,
    type: type?.id,
    how: cls.how,
    files: cls.files,
    scope,
    generated,
    changelog,
    commands,
    body: '',
    ready,
  };
  result.body = prBody(root, t, result, fragments, o.noChangelog);
  return result;
}

const MARK: Record<CommandResult['state'], string> = {
  pass: 'pass',
  fail: 'FAIL',
  manual: 'run yourself',
  skipped: 'skipped',
  listed: 'not run',
};

/** The checks as plain lines (for the pull request body and the terminal). */
export function checkLines(r: PrReadyResult): string[] {
  const out: string[] = [];
  for (const l of [...r.scope, ...r.generated, ...r.changelog])
    out.push(`${l.ok ? 'done' : l.blocking ? 'TODO' : 'todo'}  ${l.label}`);
  for (const x of r.commands) out.push(`${MARK[x.state].padEnd(12)}  ${x.command}`);
  return out;
}

function prBody(
  root: string,
  t: ContribTypes,
  r: PrReadyResult,
  fragments: string[],
  noChangelog?: string,
): string {
  const type = t.types.find((x) => x.id === r.type);
  const tpl = type ? path.join(root, templatePath(type.pr_template)) : undefined;
  const template = tpl && fs.existsSync(tpl) ? fs.readFileSync(tpl, 'utf8').trim() : '';
  const parts = [
    '## What and why',
    '',
    '<!-- Three lines: what changed, why, for whom. -->',
    '',
    '## Type',
    '',
    type ? `${type.id}: ${type.title}` : 'none matched: see the scope lines below',
    '',
    '## rwa pr ready',
    '',
    '```',
    `rwa pr ready (base ${r.base}): ${r.ready ? 'ready' : 'not ready'}`,
    ...checkLines(r),
    '```',
    '',
    '## Evidence',
    '',
    '<!-- Links you opened yourself: a proof run, a sample port file, an upstream doc. -->',
    '',
    '## Not tested',
    '',
    '<!-- What you did not run or could not reach. -->',
    '',
    '## Changelog',
    '',
    fragments.length
      ? fragments.join(', ')
      : noChangelog
        ? `no-changelog: ${noChangelog}`
        : 'no-changelog: <reason>',
  ];
  if (template) parts.push('', template);
  return `${parts.join('\n')}\n`;
}

export function renderPrReady(r: PrReadyResult): string {
  const out: string[] = [];
  out.push(
    c.bold(
      `rwa pr ready: ${r.type ? `type ${r.type}` : 'no type'}, ${r.files.length} changed file(s) against ${r.base}`,
    ),
  );
  const section = (title: string, lines: ReadyLine[]) => {
    if (!lines.length) return;
    out.push('', c.bold(title));
    for (const l of lines) {
      const mark = l.ok ? c.green('done') : l.blocking ? c.red('TODO') : c.yellow('todo');
      out.push(`  ${mark}  ${l.label}`);
      if (l.fix) out.push(`        -> ${l.fix}`);
    }
  };
  section('SCOPE', r.scope);
  section('GENERATED FILES', r.generated);
  section('CHANGELOG', r.changelog);
  if (r.commands.length) {
    out.push('', c.bold('CHECKS'));
    for (const x of r.commands) {
      const m =
        x.state === 'pass'
          ? c.green('pass')
          : x.state === 'fail'
            ? c.red('FAIL')
            : x.state === 'skipped'
              ? c.yellow('skipped')
              : c.dim(MARK[x.state]);
      out.push(`  ${m}  ${x.command}`);
      if (x.state === 'fail' && x.tail) out.push(`        ${c.dim(x.tail)}`);
    }
    if (r.commands.some((x) => x.state === 'skipped'))
      out.push(c.dim('  (checks run once the TODO lines above are fixed)'));
  }
  out.push(
    '',
    r.ready
      ? c.green('ready: paste the body below into the pull request')
      : c.red('not ready: fix the TODO and FAIL lines first'),
  );
  out.push('', c.bold('PULL REQUEST BODY'), '-----', r.body.trimEnd(), '-----');
  return `${out.join('\n')}\n`;
}
