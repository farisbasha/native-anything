/**
 * `rwa pack done <id>`: the definition of done of a new pack pull request, as file checks. It reads the pack's proof
 * notes (packs/<id>/proof/PREREG.md, PORT-LOG.md, DEFECTS.md, README.md), the manifest and git history; it never runs
 * anything the pack contributes. `rwa pr ready` shows the same lines for a pack that is new on the branch, and they
 * block there. The cards that teach each line are harness/contrib/pack/*.md.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { c } from '../util/log.js';
import { COPYLEFT, checkPack, PERMISSIVE, TODO_MARK } from './check.js';
import { boundaryRoot, findPacksRoot } from './manifest.js';

export interface DoneLine {
  ok: boolean;
  label: string;
  fix?: string;
}

export interface DoneOptions {
  /** The ref the branch started from (default: upstream/main, origin/main, main). */
  base?: string;
  /** Replace git (tests): the stdout of `git <args>`, undefined when git fails. */
  git?: (args: string[]) => string | undefined;
}

export const PROOF_NOTES = {
  prereg: 'proof/PREREG.md',
  portLog: 'proof/PORT-LOG.md',
  defects: 'proof/DEFECTS.md',
  readme: 'proof/README.md',
} as const;

/** `## Title` sections of a Markdown file, keyed by the lower-case title. */
export function sections(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const parts = text.split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const title = (nl < 0 ? p : p.slice(0, nl)).trim().toLowerCase();
    out.set(title, nl < 0 ? '' : p.slice(nl + 1).replace(/<!--[\s\S]*?-->/g, ''));
  }
  return out;
}

const filled = (body: string | undefined): boolean =>
  !!body && body.split('\n').some((l) => l.trim() && !l.includes(TODO_MARK));

/** Data rows of the first Markdown table in a text: cells, header row and separator removed. */
export function tableRows(text: string): { header: string[]; rows: string[][] } {
  const lines = text.split('\n').filter((l) => l.trim().startsWith('|'));
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((x) => x.trim());
  if (lines.length < 2) return { header: [], rows: [] };
  const header = cells(lines[0]).map((h) => h.toLowerCase());
  const rows = lines
    .slice(1)
    .filter((l) => !/^\|?\s*:?-{3,}/.test(l.trim()))
    .map(cells);
  return { header, rows };
}

const read = (f: string): string | undefined => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : undefined);

function defaultGit(root: string): (args: string[]) => string | undefined {
  return (args) => {
    const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    return r.status === 0 ? r.stdout : undefined;
  };
}

function defaultBaseRef(git: (a: string[]) => string | undefined): string | undefined {
  for (const ref of ['upstream/main', 'origin/main', 'main'])
    if (git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) !== undefined) return ref;
  return undefined;
}

/**
 * Is the pack new on the branch? `undefined` when git cannot say (the base ref is not in this checkout, for example a
 * shallow clone): the caller must not read that as "new" or as "fine".
 */
export function packIsNew(
  root: string,
  id: string,
  base: string,
  git = defaultGit(root),
): boolean | undefined {
  if (git(['rev-parse', '--verify', '--quiet', `${base}^{commit}`]) === undefined) return undefined;
  return git(['cat-file', '-e', `${base}:packs/${id}/pack.yaml`]) === undefined;
}

/**
 * The pathspecs of a pack's port: an API proof's `port/` (without the README the scaffold puts there), the `portDir`
 * of each web proof, and any other sample folder under the pack's `examples/`.
 */
export function portPathspecs(root: string, id: string): string[] {
  const out = [`examples/api-${id}/port`, `:(exclude)examples/api-${id}/port/README.md`];
  const dir = path.join(root, 'packs', id, 'examples');
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const rel = `packs/${id}/examples/${e.name}`;
    let portDir: string | undefined;
    try {
      portDir = JSON.parse(fs.readFileSync(path.join(dir, e.name, 'web-proof.json'), 'utf8')).portDir;
    } catch {
      // not a web proof: the whole folder is the sample
    }
    out.push(portDir ? `${rel}/${portDir}` : rel);
  }
  return out;
}

/** The part of a pre-registration that is frozen once the port starts: everything above "## Amendments". */
export const frozenPart = (text: string): string => text.split(/^## Amendments\b/m)[0].trim();

/** Pre-registered before the port: PREREG.md was complete before the first port commit and is unchanged since. */
function preregOrder(
  root: string,
  id: string,
  base: string | undefined,
  git: (a: string[]) => string | undefined,
): DoneLine {
  const rel = `packs/${id}/${PROOF_NOTES.prereg}`;
  const label = 'pre-registration before the port';
  const fix = `commit the filled ${rel} before any port file (card harness/contrib/pack/2-prereg.md)`;
  if (!base || git(['rev-parse', '--verify', '--quiet', `${base}^{commit}`]) === undefined)
    return { ok: false, label: `${label}: no base ref to compare with`, fix: 'pass --base <ref>' };
  const now = read(path.join(root, rel)) ?? '';
  const unchanged = (then: string, where: string): DoneLine =>
    frozenPart(then) === frozenPart(now)
      ? { ok: true, label: `${label}: ${where}, unchanged above "Amendments"` }
      : {
          ok: false,
          label: `${rel} was changed above "## Amendments" after it was registered (${where})`,
          fix: 'restore the registered text and say what changed, when and why under "## Amendments"',
        };
  const onBase = git(['show', `${base}:${rel}`]);
  if (onBase !== undefined) return unchanged(onBase, `registered on ${base}`);
  if (git(['cat-file', '-e', `HEAD:${rel}`]) === undefined)
    return { ok: false, label: `${label}: ${rel} is not committed yet`, fix };
  const port = (
    git(['log', '--reverse', '--format=%H', `${base}..HEAD`, '--', ...portPathspecs(root, id)]) ?? ''
  )
    .split('\n')
    .filter(Boolean)[0];
  if (!port) return { ok: false, label: `${label}: no port file is committed yet`, fix: 'commit the port' };
  const before = git(['show', `${port}^:${rel}`]);
  if (before === undefined)
    return {
      ok: false,
      label: `${label}: it is not in the commits before the first port commit ${port.slice(0, 7)}`,
      fix,
    };
  if (before.includes(TODO_MARK))
    return {
      ok: false,
      label: `${label}: it still had ${TODO_MARK} when the port began (${port.slice(0, 7)})`,
      fix,
    };
  return unchanged(before, `complete before the first port commit ${port.slice(0, 7)}`);
}

const SHA = /\b[0-9a-f]{40}\b/;
const RULE_ID = /\b[a-z][a-z0-9-]*\.\d{2}\b/g;

export function packDone(root: string, id: string, o: DoneOptions = {}): DoneLine[] {
  const dir = path.join(root, 'packs', id);
  const git = o.git ?? defaultGit(root);
  const base = o.base ?? defaultBaseRef(git);
  const lines: DoneLine[] = [];
  const res = checkPack(dir, {});
  const m = res.manifest;

  // 1. status
  lines.push({
    ok: !m?.status || m.status === 'experimental',
    label: 'no status claimed in pack.yaml (it stays experimental until a proof from main)',
    fix: `delete the status line in packs/${id}/pack.yaml`,
  });

  // 2. mappings with evidence, nothing left to fill
  const ev = res.mappings;
  lines.push({
    ok: ev.total > 0 && ev.withEvidence === ev.total,
    label: `mappings with evidence: ${ev.withEvidence} of ${ev.total}`,
    fix: `add an evidence link per mapping file in packs/${id}/mappings/README.md (rwa pack check packs/${id})`,
  });
  const todos = res.findings.find((f) => f.code === 'todo');
  lines.push({
    ok: !todos,
    label: todos ? todos.message : `no ${TODO_MARK} left`,
    fix: todos ? `rwa pack check packs/${id}` : undefined,
  });

  // 3. pre-registration
  const prereg = read(path.join(dir, PROOF_NOTES.prereg));
  if (prereg === undefined)
    lines.push({
      ok: false,
      label: `${PROOF_NOTES.prereg} is missing`,
      fix: `rwa new pack writes it; copy templates/pack/common/proof/PREREG.md.tpl into packs/${id}/proof/`,
    });
  else {
    const s = sections(prereg);
    const app = s.get('application') ?? '';
    const missing = ['application', 'what will be compared', 'pass criteria', 'not compared'].filter(
      (k) => !filled(s.get(k)),
    );
    // only the "Licence:" line: the candidates line names the licences of applications that were not used
    const words = (
      /^\s*[-*]?\s*licen[cs]e\s*:(.*)$/im
        .exec(app)?.[1]
        .toLowerCase()
        .match(/[a-z0-9.-]+/g) ?? []
    ).map((w) => w.replace(/\.$/, ''));
    const licence = words.find((w) => PERMISSIVE.has(w));
    const copyleft = words.some((w) => COPYLEFT.test(w));
    const problems = [
      ...missing.map((k) => `"## ${k}" is empty`),
      ...(/https?:\/\/\S+/.test(app) ? [] : ['no URL of the application']),
      ...(SHA.test(app) ? [] : ['no full 40-character commit']),
      ...(licence && !copyleft
        ? []
        : ['no permissive licence id on the "Licence:" line (MIT, Apache-2.0, BSD-3-Clause, ISC ...)']),
      ...(tableRows(s.get('what will be compared') ?? '').rows.length >= 3
        ? []
        : ['"## What will be compared" needs a table with at least 3 states or requests']),
      ...(prereg.includes(TODO_MARK) ? [`${TODO_MARK} left`] : []),
    ];
    lines.push({
      ok: problems.length === 0,
      label: problems.length
        ? `${PROOF_NOTES.prereg}: ${problems.join('; ')}`
        : `${PROOF_NOTES.prereg}: application, pinned commit, licence, ${tableRows(s.get('what will be compared') ?? '').rows.length} states or requests, criteria`,
      fix: problems.length ? 'harness/contrib/pack/1-original.md and 2-prereg.md' : undefined,
    });
    lines.push(preregOrder(root, id, base, git));
  }

  // 4. port log, turned into rules
  const log = read(path.join(dir, PROOF_NOTES.portLog));
  if (log === undefined)
    lines.push({
      ok: false,
      label: `${PROOF_NOTES.portLog} is missing`,
      fix: 'harness/contrib/pack/3-port.md',
    });
  else {
    const s = sections(log);
    const entries = (s.get('log') ?? '').split('\n').filter((l) => /^(\s*[-*]|\s*\d+\.|###)\s/.test(l));
    const ids = [...new Set((s.get('turned into rules') ?? '').match(RULE_ID) ?? [])];
    const ruleText = ['mappings', 'checklists']
      .flatMap((d) => {
        const p = path.join(dir, d);
        return fs.existsSync(p)
          ? fs
              .readdirSync(p)
              .filter((f) => f.endsWith('.md'))
              .map((f) => fs.readFileSync(path.join(p, f), 'utf8'))
          : [];
      })
      .join('\n');
    const unknown = ids.filter(
      (x) => !new RegExp(`(^|[|\\s])${x.replace('.', '\\.')}\\b`, 'm').test(ruleText),
    );
    const problems = [
      ...(filled(s.get('what i read')) ? [] : ['"## What I read" is empty']),
      ...(entries.length >= 3 ? [] : [`"## Log" has ${entries.length} entries (at least 3)`]),
      ...(ids.length ? [] : ['"## Turned into rules" names no rule id']),
      ...(unknown.length ? [`rule ids not found in mappings/ or checklists/: ${unknown.join(', ')}`] : []),
      ...(log.includes(TODO_MARK) ? [`${TODO_MARK} left`] : []),
    ];
    lines.push({
      ok: problems.length === 0,
      label: problems.length
        ? `${PROOF_NOTES.portLog}: ${problems.join('; ')}`
        : `${PROOF_NOTES.portLog}: ${entries.length} entries, ${ids.length} rule(s) it produced`,
      fix: problems.length ? 'harness/contrib/pack/3-port.md' : undefined,
    });
  }

  // 5. a local proof report
  const proofErr = res.findings.find((f) => /^proof-/.test(f.code));
  lines.push({
    ok: !!m?.proof?.report && !proofErr,
    label: m?.proof?.report
      ? proofErr
        ? `proof report: ${proofErr.message}`
        : `local proof report linked: ${m.proof.report}`
      : 'no proof report linked in pack.yaml (proof.report)',
    fix: m?.proof?.report && !proofErr ? undefined : 'harness/contrib/pack/4-prove.md',
  });

  // 6. planted defects
  const defects = read(path.join(dir, PROOF_NOTES.defects));
  if (defects === undefined)
    lines.push({
      ok: false,
      label: `${PROOF_NOTES.defects} is missing`,
      fix: 'harness/contrib/pack/4-prove.md',
    });
  else {
    const t = tableRows(defects);
    const ri = t.header.indexOf('result');
    const wi = t.header.findIndex((h) => h.startsWith('why'));
    const rows = t.rows.filter((r) => r.some((x) => x && !x.includes(TODO_MARK)));
    const results = rows.map((r) => (ri >= 0 ? (r[ri] ?? '').toLowerCase() : ''));
    const undecided = results.filter((x) => x !== 'caught' && x !== 'missed').length;
    const unexplained = rows.filter((r, i) => results[i] === 'missed' && !(wi >= 0 && r[wi])).length;
    const caught = results.filter((x) => x === 'caught').length;
    const problems = [
      ...(ri < 0 ? ['the table needs a "Result" column'] : []),
      ...(rows.length >= 3 ? [] : [`${rows.length} planted defect(s) (at least 3)`]),
      ...(undecided ? [`${undecided} row(s) without "caught" or "missed"`] : []),
      ...(unexplained ? [`${unexplained} missed row(s) without a reason in "Why missed"`] : []),
    ];
    lines.push({
      ok: problems.length === 0,
      label: problems.length
        ? `${PROOF_NOTES.defects}: ${problems.join('; ')}`
        : `${PROOF_NOTES.defects}: ${caught} of ${rows.length} planted defects caught`,
      fix: problems.length ? 'harness/contrib/pack/4-prove.md' : undefined,
    });
  }

  // 7. what is not covered
  const readme = read(path.join(dir, PROOF_NOTES.readme));
  const nc = readme ? sections(readme).get('not covered') : undefined;
  const items = (nc ?? '').split('\n').filter((l) => /^\s*[-*]\s+\S/.test(l) && !l.includes(TODO_MARK));
  lines.push({
    ok: items.length > 0,
    label: items.length
      ? `${PROOF_NOTES.readme}: "Not covered" lists ${items.length} item(s)`
      : `${PROOF_NOTES.readme}: "## Not covered" is missing or empty`,
    fix: items.length ? undefined : 'harness/contrib/pack/6-submit.md',
  });
  return lines;
}

export function packDoneCommand(arg: string | undefined, o: DoneOptions = {}, cwd = process.cwd()): number {
  if (!arg) throw new Error('usage: rwa pack done <pack-id> [--base <ref>]');
  const root = findPacksRoot(cwd) ?? boundaryRoot(path.resolve(cwd, arg));
  if (!fs.existsSync(path.join(root, 'packs', arg, 'pack.yaml')))
    throw new Error(`no pack "${arg}" under ${path.join(root, 'packs')}`);
  const lines = packDone(root, arg, o);
  console.log(c.bold(`pack ${arg}: definition of done (harness/contrib/pack.md)`));
  for (const l of lines) {
    console.log(`  ${l.ok ? c.green('done') : c.red('TODO')}  ${l.label}`);
    if (!l.ok && l.fix) console.log(`        -> ${l.fix}`);
  }
  const ok = lines.every((l) => l.ok);
  console.log(
    `\n${ok ? c.green('done: a maintainer can prove this pack') : c.red('not done: fix the TODO lines first')}`,
  );
  return ok ? 0 : 1;
}
