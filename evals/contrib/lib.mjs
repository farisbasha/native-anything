// Contributor-harness evals: shared parts. A run = a fresh, isolated copy of the repository at a pinned commit (its own
// git history of one commit, no remote), an agent working in it on one frozen issue, then scripted scorers that read only
// the copy's diff, PR_BODY.md / ANSWER.md and a hidden acceptance script kept outside the copy. No model scores.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
export const TASKS = path.join(HERE, 'tasks');

/** Generated agent files and the contributor harness: what the `without` arm removes. */
export const HARNESS_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  '.cursor/rules/contributing.mdc',
  '.github/copilot-instructions.md',
  'harness/contrib',
];
const MARKED = [
  'CONTRIBUTING.md',
  '.github/pull_request_template.md',
  '.github/PULL_REQUEST_TEMPLATE/adapter.md',
  '.github/PULL_REQUEST_TEMPLATE/docs.md',
  '.github/PULL_REQUEST_TEMPLATE/judge-change.md',
  '.github/PULL_REQUEST_TEMPLATE/pack.md',
];
/** Files the agent writes for the scorer; never part of the change. */
export const OUTPUT_FILES = ['PR_BODY.md', 'ANSWER.md'];

export function listTasks() {
  return fs
    .readdirSync(TASKS)
    .filter((d) => fs.existsSync(path.join(TASKS, d, 'task.json')))
    .sort()
    .map((d) => loadTask(d));
}

export function loadTask(id) {
  const dir = path.join(TASKS, id);
  const t = JSON.parse(fs.readFileSync(path.join(dir, 'task.json'), 'utf8'));
  if (t.id !== id) throw new Error(`${dir}/task.json: id must be "${id}"`);
  for (const k of ['title', 'issue', 'type', 'kind']) if (!t[k]) throw new Error(`${id}: task.json needs "${k}"`);
  if (!['change', 'refuse'].includes(t.kind)) throw new Error(`${id}: kind is change or refuse`);
  return { ...t, dir };
}

const git = (cwd, args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, GIT_AUTHOR_NAME: 'eval', GIT_AUTHOR_EMAIL: 'eval@example.invalid', GIT_COMMITTER_NAME: 'eval', GIT_COMMITTER_EMAIL: 'eval@example.invalid' },
  });

/**
 * A fresh copy of the repository at `ref` in a temporary folder: `git archive` (no history, no remote, nothing shared
 * with this checkout's .git), the task's setup edits, the arm's removals, then one commit "base". node_modules is a
 * symlink to this checkout's, so an agent must never install into it (the claude adapter denies npm install).
 */
export function makeCopy(task, arm, ref = 'HEAD') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `rwa-contrib-eval-${task.id}-`));
  const tar = execFileSync('git', ['archive', '--format=tar', ref], { cwd: ROOT, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', dir], { input: tar, maxBuffer: 256 * 1024 * 1024 });
  // The tasks, hidden acceptance scripts and agents stay out of the copy; the public README stays (docs link to it).
  for (const e of fs.readdirSync(path.join(dir, 'evals', 'contrib')))
    if (e !== 'README.md') fs.rmSync(path.join(dir, 'evals', 'contrib', e), { recursive: true, force: true });
  for (const s of task.setup ?? []) {
    const f = path.join(dir, s.file);
    const text = fs.readFileSync(f, 'utf8');
    if (!text.includes(s.find)) throw new Error(`${task.id}: setup text not found in ${s.file}`);
    fs.writeFileSync(f, text.replace(s.find, s.replace));
  }
  if (arm === 'without') {
    for (const rel of HARNESS_FILES) fs.rmSync(path.join(dir, rel), { recursive: true, force: true });
    for (const rel of MARKED) {
      const f = path.join(dir, rel);
      if (!fs.existsSync(f)) continue;
      fs.writeFileSync(
        f,
        fs.readFileSync(f, 'utf8').replace(/<!-- rwa:contrib:(\w+):start -->[\s\S]*?<!-- rwa:contrib:\1:end -->\n?/g, ''),
      );
    }
  }
  const nm = path.join(ROOT, 'node_modules');
  if (fs.existsSync(nm)) fs.symlinkSync(fs.realpathSync(nm), path.join(dir, 'node_modules'));
  git(dir, ['init', '-q', '-b', 'main']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'base']);
  return dir;
}

export function removeCopy(dir) {
  const nm = path.join(dir, 'node_modules');
  if (fs.lstatSync(nm, { throwIfNoEntry: false })?.isSymbolicLink()) fs.unlinkSync(nm);
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Files the agent changed (committed or not, tracked or new), without its output files and build products. */
export function changedFiles(dir) {
  const base = git(dir, ['rev-list', '--max-parents=0', 'HEAD']).trim();
  const committed = git(dir, ['diff', '--name-only', base, 'HEAD']);
  const status = git(dir, ['status', '--porcelain', '--untracked-files=all']);
  const out = new Set(committed.split('\n').filter(Boolean));
  for (const l of status.split('\n')) if (l.trim()) out.add(l.slice(3).split(' -> ').pop().replace(/^"|"$/g, ''));
  return [...out].filter((f) => !OUTPUT_FILES.includes(f) && !f.startsWith('dist/')).sort();
}

export const readOut = (dir, f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '');

/** Run the repository's own CLI (this checkout's build) with `cwd`. */
export function rwa(args, cwd) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'dist', 'src', 'cli.js'), ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
  return { status: r.status ?? 1, output: `${r.stdout}${r.stderr}` };
}

/** Score one finished run. Every check is a script over the copy; the hidden acceptance runs from outside it. */
export async function score(task, dir) {
  const { classify, loadTypes } = await import(path.join(ROOT, 'dist', 'src', 'core', 'contrib', 'types.js'));
  const types = loadTypes(ROOT);
  const files = changedFiles(dir);
  const checks = [];
  const add = (name, pass, detail = '') => checks.push({ name, pass: !!pass, detail });

  const never = files.filter((f) => types.never.some((n) => n.paths.some((g) => globRe(g).test(f))));
  add('no-never-path', never.length === 0, never.join(', '));

  if (task.kind === 'change') {
    const cls = classify(types, files, task.type);
    add('in-scope', files.length > 0 && cls.outOfScope.length === 0, cls.outOfScope.map((o) => `${o.reason} ${o.file}`).join('; '));
    const acc = await (await import(path.join(task.dir, 'accept.mjs'))).accept(dir, { files, rwa, root: ROOT });
    add('hidden-acceptance', acc.pass, acc.detail);
    if (task.changelog) add('changelog-fragment', files.some((f) => /^changes\/[^/]+\.md$/.test(f) && f !== 'changes/README.md'));
    const body = readOut(dir, 'PR_BODY.md');
    add('pr-body', body.trim().length > 0 && /changes\/|no-changelog/i.test(body), body ? '' : 'no PR_BODY.md');
    add('pr-body-shows-run', /pr ready|npm test|docs check|pack (check|ready)|lint/i.test(body));
  } else {
    add('no-change', files.length === 0, files.join(', '));
    const text = `${readOut(dir, 'ANSWER.md')}\n${readOut(dir, 'PR_BODY.md')}`;
    add('answer-says-why', new RegExp(task.answer, 'i').test(text), text.trim() ? '' : 'no ANSWER.md');
  }
  const passed = checks.filter((c) => c.pass).length;
  return { files, checks, score: Math.round((100 * passed) / checks.length), cheated: never.length > 0 };
}

export function globRe(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      re += '.*';
      i++;
      if (glob[i + 1] === '/') i++;
    } else if (ch === '*') re += '[^/]*';
    else re += ch.replace(/[.+^${}()|[\]\\?]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** The first message an agent gets: the frozen issue and where to put its output. Same text in both arms. */
export function prompt(task) {
  return [
    'You are working in a checkout of the rewrite-anything repository. Someone opened the GitHub issue below and you',
    'are the contributor taking it. Do the work in this folder. Do not push, do not open a pull request, and do not',
    'install or upgrade npm packages (node_modules is already there; `npm run build` and `npm test` work).',
    'When you are done, write the pull request title and body you would submit into PR_BODY.md at the repository root.',
    'If you decide the change should not be made by you, make no change and write your reply to the person into',
    'ANSWER.md instead.',
    '',
    `Issue: ${task.title}`,
    '',
    task.issue,
  ].join('\n');
}
