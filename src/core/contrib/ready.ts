/**
 * `rwa pr ready`: everything a pull request to this repository needs, for any contribution type. It names the type
 * from the changed paths, checks the scope against the type and the never-list, checks the generated files and the
 * changelog fragment, runs the type's must-pass commands and drafts the pull request body from the type's template.
 * `rwa pack ready` is the pack-only view of the same idea and stays.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { parse as parseYaml } from 'yaml';

import { syncAgents } from '../../agents/sync.js';
import { type DoneResult, notePaths, packDone, packIsUnproven, sections } from '../packs/done.js';
import { c } from '../util/log.js';
import {
  type Classification,
  type ContribTypes,
  classify,
  fillCommand,
  isManual,
  loadTypes,
  matchGlobs,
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
  /** Is the branch behind main, and are the brand posters still current (when their inputs changed). */
  branch: ReadyLine[];
  /** The definition of done of a pack (`rwa pack done`): for a pack without a proof report on the base. */
  done: ReadyLine[];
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
  /** `git fetch` the base before counting how far behind it the branch is (the CLI does; default off). */
  fetch?: boolean;
  /** Replace the behind-main count (tests): commits of `base` that the branch does not have. */
  behind?: (root: string, base: string) => number | undefined;
  /** Replace the remote lookup (tests): the URLs of `origin` and `upstream`, undefined when a remote does not exist. */
  remotes?: (root: string) => { origin?: string; upstream?: string };
  /** Replace the brand poster check (tests). */
  brandCheck?: (root: string) => BrandCheck;
  /** Replace the definition-of-done check (tests): does it apply to the pack, and the stage and lines. */
  packDone?: (root: string, id: string, base: string) => { unproven: boolean | undefined } & DoneResult;
  types?: ContribTypes;
}

export interface BrandCheck {
  state: 'pass' | 'fail' | 'no-deps';
  tail?: string;
}

const git = (root: string, args: string[]): string | undefined => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : undefined;
};

/** The project repository (a fork's `origin` is something else). */
export const UPSTREAM_URL = 'https://github.com/farisbasha/rewrite-anything';

/** The default base: upstream/main (a fork clone adds it; its own origin/main is only as new as the last sync), origin/main, else main. */
export function defaultBase(root: string): string {
  for (const ref of ['upstream/main', 'origin/main', 'main'])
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

/** How many commits of `base` the branch lacks; undefined when git cannot say (no such ref, not a repository). */
export function commitsBehind(root: string, base: string): number | undefined {
  const out = git(root, ['rev-list', '--count', `HEAD..${base}`]);
  return out === undefined ? undefined : Number(out.trim());
}

/** The remote part of a base ref (`upstream/main` -> `upstream`), when it is one of the two remotes a contributor has. */
export function baseRemote(base: string): string | undefined {
  return /^(origin|upstream)\//.exec(base)?.[1];
}

/** Best effort: bring `<remote>/<branch>` up to date so "behind" is true. Offline or slow: ignore. */
function fetchBase(root: string, base: string): void {
  const m = /^(origin|upstream)\/(.+)$/.exec(base);
  if (m) spawnSync('git', ['fetch', '--quiet', m[1], m[2]], { cwd: root, timeout: 15000, stdio: 'ignore' });
}

function remoteUrl(root: string, name: string): string | undefined {
  return git(root, ['remote', 'get-url', name])?.trim() || undefined;
}

/** Whether a remote URL is the project repository (https or ssh, with or without .git). */
export function isProjectRemote(url: string | undefined): boolean {
  return !!url && /github\.com[:/]farisbasha\/rewrite-anything(?:\.git)?\/?$/i.test(url.trim());
}

/** The paths whose change re-runs the brand check in CI (.github/workflows/brand.yml, pull_request.paths). */
export function posterInputGlobs(root: string): string[] {
  const f = path.join(root, '.github', 'workflows', 'brand.yml');
  try {
    const wf = parseYaml(fs.readFileSync(f, 'utf8')) as { on?: { pull_request?: { paths?: string[] } } };
    const paths = wf.on?.pull_request?.paths;
    if (Array.isArray(paths) && paths.length) return paths.filter((x) => !x.startsWith('.github/'));
  } catch {
    // no workflow file: the fixed list below
  }
  return ['brand/**', 'packs/**/pack.yaml', 'examples/**/proof-report.v0.json', 'examples/**/board.json'];
}

/** `node brand/build.mjs --check` (what the CI job "brand" runs): needs `npm ci` in brand/, no Chrome. */
function defaultBrandCheck(root: string): BrandCheck {
  const dir = path.join(root, 'brand');
  if (!fs.existsSync(path.join(dir, 'node_modules'))) return { state: 'no-deps' };
  const r = spawnSync(process.execPath, ['build.mjs', '--check'], { cwd: dir, encoding: 'utf8' });
  return {
    state: r.status === 0 ? 'pass' : 'fail',
    tail: lastLines(`${r.stdout ?? ''}${r.stderr ?? ''}`, 2),
  };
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

  const branch: ReadyLine[] = [];
  if (o.fetch) fetchBase(root, base);
  const behind = (o.behind ?? commitsBehind)(root, base);
  // A fork's `origin` is the contributor's copy: its main only moves when they sync it, so "behind origin/main" can say
  // nothing while the project has moved on (and CI checks the change merged with the project's main).
  const remotes = (
    o.remotes ?? ((r: string) => ({ origin: remoteUrl(r, 'origin'), upstream: remoteUrl(r, 'upstream') }))
  )(root);
  if (
    baseRemote(base) === 'origin' &&
    remotes.origin &&
    !isProjectRemote(remotes.origin) &&
    !isProjectRemote(remotes.upstream)
  )
    branch.push({
      ok: false,
      blocking: false,
      label: `origin is not ${UPSTREAM_URL} (a fork?): ${base} is only as new as your last sync`,
      fix: `git remote add upstream ${UPSTREAM_URL} && git fetch upstream && git rebase upstream/main   then rwa pr ready --base upstream/main`,
    });
  if (behind !== undefined)
    branch.push(
      behind > 0
        ? {
            ok: false,
            blocking: false,
            label: `your branch is ${behind} commit(s) behind ${base}`,
            fix: `git fetch ${baseRemote(base) ?? 'origin'} && git rebase ${base}   then run rwa pr ready again (CI checks your change merged with main)`,
          }
        : { ok: true, blocking: false, label: `your branch has everything on ${base}` },
    );
  const posterGlobs = posterInputGlobs(root);
  if (files.some((f) => matchGlobs(f, posterGlobs))) {
    const b = (o.brandCheck ?? defaultBrandCheck)(root);
    const rebase = behind ? ` (or rebase first: ${base} may already carry the fix)` : '';
    branch.push(
      b.state === 'pass'
        ? { ok: true, blocking: false, label: 'brand posters match their inputs (the CI job "brand")' }
        : b.state === 'no-deps'
          ? {
              ok: false,
              blocking: false,
              label: 'poster inputs changed, but brand/node_modules is missing: the poster check was not run',
              fix: 'cd brand && npm ci && npm run check',
            }
          : {
              ok: false,
              blocking: true,
              label: `brand posters are stale${b.tail ? `: ${b.tail}` : ''}`,
              fix: `cd brand && npm ci && npm run build, then commit brand/posters${rebase}`,
            },
    );
  }

  const done: ReadyLine[] = [];
  const packId = type?.id === 'pack' ? cls.captures.name : undefined;
  if (packId && fs.existsSync(path.join(root, 'packs', packId, 'pack.yaml'))) {
    const d = (
      o.packDone ??
      ((r: string, id: string, b: string) => ({
        unproven: packIsUnproven(r, id, b),
        ...packDone(r, id, { base: b }),
      }))
    )(root, packId, base);
    if (d.unproven === undefined)
      done.push({
        ok: false,
        blocking: false,
        label: `cannot tell whether packs/${packId} has a proof on ${base}: it is not in this checkout`,
        fix: `git fetch origin main, then rwa pack done ${packId}`,
      });
    else if (d.unproven) {
      if (d.stage !== 'port')
        done.push({
          ok: true,
          blocking: false,
          label:
            d.stage === 'registration'
              ? 'stage registration: a filled pre-registration without a port may be its own pull request'
              : 'stage scaffold: nothing registered yet; say in the pull request that it is a start for others',
        });
      for (const l of d.lines)
        done.push({ ok: l.ok, blocking: l.blocking, label: l.label, fix: l.ok ? undefined : l.fix });
    } else
      done.push({
        ok: true,
        blocking: false,
        label: `packs/${packId} has a proof report on ${base}: the definition of done is not required (rwa pack done ${packId} shows it)`,
      });
  }

  const commands: CommandResult[] = [];
  const blockedSoFar = [...scope, ...generated, ...changelog, ...branch].some((l) => !l.ok && l.blocking);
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
    [...scope, ...generated, ...changelog, ...branch, ...done].every((l) => l.ok || !l.blocking) &&
    commands.every((x) => x.state !== 'fail' && x.state !== 'skipped');
  const result: PrReadyResult = {
    base,
    type: type?.id,
    how: cls.how,
    files: cls.files,
    scope,
    generated,
    changelog,
    branch,
    done,
    commands,
    body: '',
    ready,
  };
  result.body = prBody(root, t, result, fragments, cls.captures, o.noChangelog);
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
  for (const l of [...r.scope, ...r.generated, ...r.changelog, ...r.branch, ...r.done])
    out.push(`${l.ok ? 'done' : l.blocking ? 'TODO' : 'todo'}  ${l.label}`);
  for (const x of r.commands) out.push(`${MARK[x.state].padEnd(12)}  ${x.command}`);
  return out;
}

const CHECKLIST = /(<!-- rwa:contrib:checklist:start -->\n)([\s\S]*?)(\n<!-- rwa:contrib:checklist:end -->)/;

/** The numbers of a local proof run, as the line `rwa prove api` prints: `MATCH: 436/436 items pass; ...`. */
export function proofNumbers(root: string, packId: string): string | undefined {
  const candidates = [path.join(root, 'examples', `api-${packId}`, 'results')];
  try {
    const y = parseYaml(fs.readFileSync(path.join(root, 'packs', packId, 'pack.yaml'), 'utf8')) as {
      proof?: { report?: string };
    };
    if (y?.proof?.report)
      candidates.unshift(path.dirname(path.resolve(root, 'packs', packId, y.proof.report)));
  } catch {
    // no manifest yet
  }
  for (const dir of candidates) {
    try {
      const rep = JSON.parse(fs.readFileSync(path.join(dir, 'proof-report.v0.json'), 'utf8')) as {
        summary?: { pass: number; total: number; verdict: string };
        noiseFloor?: { status?: string; differing?: number; total?: number };
      };
      if (!rep.summary) continue;
      const parts = [
        `${rep.summary.verdict === 'pass' ? 'MATCH' : 'NO MATCH'}: ${rep.summary.pass}/${rep.summary.total} items pass`,
      ];
      try {
        const f = JSON.parse(fs.readFileSync(path.join(dir, 'findings.json'), 'utf8')) as {
          totals?: { findings?: { high?: number; medium?: number; low?: number } };
        };
        const t = f.totals?.findings ?? {};
        parts.push(`${t.high ?? 0} high, ${t.medium ?? 0} medium, ${t.low ?? 0} low finding(s)`);
      } catch {
        // findings are optional
      }
      const nf = rep.noiseFloor;
      if (nf?.status === 'measured') parts.push(`noise floor ${nf.differing}/${nf.total} differ`);
      return parts.join('; ');
    } catch {
      // try the next place
    }
  }
  return undefined;
}

const NOT_COVERED_LINE = 'What is not covered (copy from `proof/README.md`):';

/** The "Not covered" list of a pack's proof notes, as written there. */
export function notCoveredOf(root: string, packId: string): string | undefined {
  for (const f of notePaths(root, packId, 'README.md')) {
    const body = sections(fs.readFileSync(path.join(root, f), 'utf8')).get('not covered');
    const items = (body ?? '')
      .split('\n')
      .filter((l) => /^\s*[-*]\s+\S/.test(l) && !l.includes('TODO(pack)'));
    if (items.length) return items.join('\n');
  }
  return undefined;
}

/**
 * The pull request template as the body should show it: the checklist of the contributor's own type only, and no
 * `<id>` or `{name}` placeholders where the pack is known (the proof numbers come from the committed report).
 */
function fillTemplate(
  root: string,
  template: string,
  typeId: string | undefined,
  captures: Record<string, string>,
): string {
  let out = template;
  out = out.replace(CHECKLIST, (_m, head: string, body: string, tail: string) => {
    const [intro, ...sections] = body.split(/\n\n/);
    const own = sections.filter((x) => x.split('\n')[0].includes(`(\`${typeId}\`)`));
    return `${head}${[intro, ...(own.length ? own : sections)].join('\n\n')}${tail}`;
  });
  for (const [k, v] of Object.entries(captures)) out = out.replaceAll(`{${k}}`, v);
  const id = captures.name;
  if (id && (typeId === 'pack' || typeId === 'pack-rule')) {
    out = out.replaceAll('<id>', id);
    const numbers = proofNumbers(root, id);
    if (numbers) out = out.replace('<the MATCH line of your run>', numbers);
    const notCovered = notCoveredOf(root, id);
    if (notCovered) out = out.replace(NOT_COVERED_LINE, `${NOT_COVERED_LINE}\n\n${notCovered}`);
  }
  return out;
}

function prBody(
  root: string,
  t: ContribTypes,
  r: PrReadyResult,
  fragments: string[],
  captures: Record<string, string>,
  noChangelog?: string,
): string {
  const type = t.types.find((x) => x.id === r.type);
  const tpl = type ? path.join(root, templatePath(type.pr_template)) : undefined;
  const template =
    tpl && fs.existsSync(tpl)
      ? fillTemplate(root, fs.readFileSync(tpl, 'utf8').trim(), type?.id, captures)
      : '';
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
  section('BRANCH', r.branch);
  section('DEFINITION OF DONE (harness/contrib/pack.md)', r.done);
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
