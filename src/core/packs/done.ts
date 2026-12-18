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
import { COPYLEFT, checkPack, licenceIdsIn, PERMISSIVE, TODO_MARK } from './check.js';
import { newestDefectTable, uncitedDefectSections } from './defects-runs.js';
import { boundaryRoot, findPacksRoot } from './manifest.js';

export interface DoneLine {
  ok: boolean;
  label: string;
  fix?: string;
  /** Does `rwa pr ready` stop on it at this stage? */
  blocking: boolean;
}

/**
 * How far the branch is: `scaffold` (nothing registered: others may fill it in), `registration` (a filled
 * pre-registration, no port yet: it may be its own pull request) or `port`. `rwa pr ready` blocks on nothing, on the
 * pre-registration, or on every line.
 */
export type DoneStage = 'scaffold' | 'registration' | 'port';

export interface DoneResult {
  stage: DoneStage;
  lines: DoneLine[];
}

export interface DoneOptions {
  /** The ref the branch started from (default: upstream/main, origin/main, main). */
  base?: string;
  /** Replace git (tests): the stdout of `git <args>`, undefined when git fails. */
  git?: (args: string[]) => string | undefined;
}

/** The notes `rwa new pack` writes under `proof/`. */
export const PROOF_NOTES = {
  prereg: 'PREREG.md',
  portLog: 'PORT-LOG.md',
  defects: 'DEFECTS.md',
  readme: 'README.md',
} as const;

/**
 * Where a note of a pack may live, as paths relative to the repository: `proof/`, then one folder per application
 * (`proof/<app>/`, `examples/<app>/`), then the API proof folder.
 */
export function notePaths(root: string, id: string, name: string): string[] {
  const out = [`packs/${id}/proof/${name}`];
  for (const d of ['proof', 'examples']) {
    const dir = path.join(root, 'packs', id, d);
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { withFileTypes: true }))
      if (e.isDirectory()) out.push(`packs/${id}/${d}/${e.name}/${name}`);
  }
  out.push(`examples/api-${id}/${name}`);
  return out.filter((f) => fs.existsSync(path.join(root, f)));
}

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
 * Does the definition of done apply: is the pack without a proof report on the base ref? A pack whose scaffold or
 * pre-registration was merged earlier is still unproven. `undefined` when git cannot say (the base ref is not in this
 * checkout, for example a shallow clone): the caller must not read that as "fine".
 */
export function packIsUnproven(
  root: string,
  id: string,
  base: string,
  git = defaultGit(root),
): boolean | undefined {
  if (git(['rev-parse', '--verify', '--quiet', `${base}^{commit}`]) === undefined) return undefined;
  const manifest = git(['show', `${base}:packs/${id}/pack.yaml`]);
  return manifest === undefined || !/^\s+report:\s*\S/m.test(manifest);
}

/**
 * The pathspecs of a pack's port: an API proof's `port/` (without the README the scaffold puts there), the port of
 * each further application's API proof (`examples/<folder>/proof.json` with this `pack` and an `app`), the `portDir`
 * of each web proof, and any other sample folder under the pack's `examples/`.
 */
export function portPathspecs(root: string, id: string): string[] {
  const out = [`examples/api-${id}/port`, `:(exclude)examples/api-${id}/port/README.md`];
  // the API proof of another application of the pack: an examples/ folder whose proof.json names the pack and an app
  const ex = path.join(root, 'examples');
  for (const d of fs.existsSync(ex) ? fs.readdirSync(ex).sort() : []) {
    if (d === `api-${id}`) continue;
    let p: { pack?: unknown; app?: unknown; portDir?: unknown } | undefined;
    try {
      p = JSON.parse(fs.readFileSync(path.join(ex, d, 'proof.json'), 'utf8'));
    } catch {
      continue;
    }
    if (p?.pack === id && typeof p.app === 'string' && typeof p.portDir === 'string')
      out.push(`examples/${d}/${p.portDir}`, `:(exclude)examples/${d}/${p.portDir}/README.md`);
  }
  const dir = path.join(root, 'packs', id, 'examples');
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const rel = `packs/${id}/examples/${e.name}`;
    const has = (f: string) => fs.existsSync(path.join(dir, e.name, f));
    let portDir: string | undefined;
    try {
      portDir = JSON.parse(fs.readFileSync(path.join(dir, e.name, 'web-proof.json'), 'utf8')).portDir;
    } catch {
      // the original and the states of a web proof that has no port yet
      if (has('build-original.sh')) continue;
    }
    out.push(portDir ? `${rel}/${portDir}` : rel);
  }
  for (const n of Object.values(PROOF_NOTES)) out.push(`:(exclude,glob)packs/${id}/examples/**/${n}`);
  return out;
}

/** The part of a pre-registration that is frozen once the port starts: everything above "## Amendments". */
export const frozenPart = (text: string): string => text.split(/^## Amendments\b/m)[0].trim();

/** Pre-registered before the port: PREREG.md was complete before the first port commit and is unchanged since. */
function preregOrder(
  root: string,
  id: string,
  rel: string,
  hasPort: boolean,
  base: string | undefined,
  git: (a: string[]) => string | undefined,
): Check {
  const label = 'pre-registration before the port';
  const fix = `commit the filled ${rel} before any port file (card harness/contrib/pack/2-prereg.md)`;
  if (!base || git(['rev-parse', '--verify', '--quiet', `${base}^{commit}`]) === undefined)
    return { ok: false, label: `${label}: no base ref to compare with`, fix: 'pass --base <ref>' };
  const now = read(path.join(root, rel)) ?? '';
  const unchanged = (then: string, where: string): Check =>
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
  if (!port)
    return hasPort
      ? {
          ok: false,
          label: `${label}: the port is not committed yet`,
          fix: 'commit the port after PREREG.md',
        }
      : { ok: true, label: `${label}: committed, no port yet` };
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

/**
 * A copyleft original (card contrib.pack.07): allowed when the pre-registration states the licence (the "Licence:" line names it),
 * the original is fetched at its pin and never vendored (a file of the example folder other than the notes names a repository of the
 * Application section), and the example folder carries the original's licence (a LICENSE file naming the same SPDX id). The example
 * folder is the folder of the pre-registration when it is one of `packs/<id>/examples/<name>/`, else `examples/api-<id>/`.
 * Returns the problem, or undefined.
 */
function copyleftOriginal(
  root: string,
  id: string,
  preregRel: string,
  app: string,
  ids: string[],
): string | undefined {
  const own = path.dirname(preregRel);
  const folder = new RegExp(`^packs/${id}/examples/[^/]+$`).test(own) ? own : `examples/api-${id}`;
  const abs = path.join(root, folder);
  const have = new Set(fs.existsSync(abs) ? licenceIdsIn(abs) : []);
  const missing = ids.filter((x) => !have.has(x));
  if (missing.length)
    return `copyleft original (${ids.join(', ')}): ${folder}/ needs its own LICENSE naming ${missing.join(', ')} (the port of a copyleft original carries its licence)`;
  const repos =
    (/^\s*[-*]?\s*repository\s*:(.*)$/im.exec(app)?.[1] ?? '').match(/https?:\/\/[^\s)>\]]+/g) ?? [];
  const keys = repos.map((u) => u.replace(/^https?:\/\//, '').replace(/\/$/, ''));
  const notes = new Set([...Object.values(PROOF_NOTES), 'LICENSE', 'LICENSE.md', 'LICENSE.txt']);
  const files = fs.existsSync(abs)
    ? fs.readdirSync(abs, { withFileTypes: true }).filter((e) => e.isFile() && !notes.has(e.name))
    : [];
  const fetched = files.some((e) => {
    const t = read(path.join(abs, e.name)) ?? '';
    return keys.some((k) => t.includes(k));
  });
  if (!fetched)
    return `copyleft original (${ids.join(', ')}): no script or pins file in ${folder}/ fetches a repository of the "Repository:" line (the original is fetched at its pin, never copied in)`;
  return undefined;
}

type Check = Omit<DoneLine, 'blocking'>;

const SHA = /\b[0-9a-f]{40}\b/;
const RULE_ID = /\b[a-z][a-z0-9-]*\.\d{2}\b/g;

export function packDone(root: string, id: string, o: DoneOptions = {}): DoneResult {
  const dir = path.join(root, 'packs', id);
  const git = o.git ?? defaultGit(root);
  const base = o.base ?? defaultBaseRef(git);
  const lines: Check[] = [];
  const hasPort = !!git(['ls-files', '-co', '--exclude-standard', '--', ...portPathspecs(root, id)])?.trim();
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
  const preregAt = lines.length;
  const preregRel = notePaths(root, id, PROOF_NOTES.prereg)[0];
  const prereg = preregRel ? read(path.join(root, preregRel)) : undefined;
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
    const copyleftIds = words.filter((w) => COPYLEFT.test(w));
    const copyleft = copyleftIds.length > 0;
    const copyleftProblem = copyleft ? copyleftOriginal(root, id, preregRel, app, copyleftIds) : undefined;
    const problems = [
      ...missing.map((k) => `"## ${k}" is empty`),
      ...(/https?:\/\/\S+/.test(app) ? [] : ['no URL of the application']),
      ...(SHA.test(app) ? [] : ['no full 40-character commit']),
      ...(copyleft
        ? copyleftProblem
          ? [copyleftProblem]
          : []
        : licence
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
        ? `${preregRel}: ${problems.join('; ')}`
        : `${preregRel}: application, pinned commit, licence, ${tableRows(s.get('what will be compared') ?? '').rows.length} states or requests, criteria`,
      fix: problems.length ? 'harness/contrib/pack/1-original.md and 2-prereg.md' : undefined,
    });
    lines.push(preregOrder(root, id, preregRel, hasPort, base, git));
  }
  const preregEnd = lines.length;

  // 4. port log, turned into rules
  const log = read(
    path.join(
      root,
      notePaths(root, id, PROOF_NOTES.portLog)[0] ?? `packs/${id}/proof/${PROOF_NOTES.portLog}`,
    ),
  );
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

  if (m?.mode === 'api' && m.proof?.report && !proofErr) {
    const rep = JSON.parse(fs.readFileSync(path.resolve(dir, m.proof.report), 'utf8')) as {
      noiseFloor?: { status?: string };
    };
    lines.push({
      ok: rep.noiseFloor?.status === 'measured',
      label: `noise floor: ${rep.noiseFloor?.status ?? 'not measured'}`,
      fix: 'run the full proof (no --noise-runs 0) and commit that report',
    });
  }

  // 6. planted defects
  const defects = read(
    path.join(
      root,
      notePaths(root, id, PROOF_NOTES.defects)[0] ?? `packs/${id}/proof/${PROOF_NOTES.defects}`,
    ),
  );
  if (defects === undefined)
    lines.push({
      ok: false,
      label: `${PROOF_NOTES.defects} is missing`,
      fix: 'harness/contrib/pack/4-prove.md',
    });
  else {
    // the newest cited run's full table, else the first one (defects-runs.ts)
    const t = newestDefectTable(defects);
    const ri = t.header.indexOf('result');
    const wi = t.header.findIndex((h) => h.startsWith('why'));
    const rows = t.rows.filter((r) => r.some((x) => x && !x.includes(TODO_MARK)));
    // the first word: "caught (flip)" in a re-run table is caught
    const results = rows.map((r) =>
      ri >= 0 ? ((r[ri] ?? '').toLowerCase().replace(/[`*]/g, '').trim().split(/\s/)[0] ?? '') : '',
    );
    // `error`: the defect was not judged (the page did not load, the build failed), neither caught nor missed (#650)
    const undecided = results.filter((x) => x !== 'caught' && x !== 'missed' && x !== 'error').length;
    const unexplained = rows.filter((r, i) => results[i] === 'missed' && !(wi >= 0 && r[wi])).length;
    const caught = results.filter((x) => x === 'caught').length;
    const problems = [
      ...(ri < 0 ? ['the table needs a "Result" column'] : []),
      ...(rows.length >= 3 ? [] : [`${rows.length} planted defect(s) (at least 3)`]),
      ...(undecided ? [`${undecided} row(s) without "caught" or "missed"`] : []),
      ...(unexplained ? [`${unexplained} missed row(s) without a reason in "Why missed"`] : []),
      ...uncitedDefectSections(defects).map(
        (u) =>
          `"${u.heading}" (line ${u.line}) cites no hosted run (a run id, or "no run cited" for an old section)`,
      ),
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
  const nc = notePaths(root, id, PROOF_NOTES.readme)
    .map((f) => sections(read(path.join(root, f)) ?? '').get('not covered'))
    .find((x) => x !== undefined);
  const items = (nc ?? '').split('\n').filter((l) => /^\s*[-*]\s+\S/.test(l) && !l.includes(TODO_MARK));
  lines.push({
    ok: items.length > 0,
    label: items.length
      ? `proof/README.md: "Not covered" lists ${items.length} item(s)`
      : `proof/README.md: "## Not covered" is missing or empty`,
    fix: items.length ? undefined : 'harness/contrib/pack/6-submit.md',
  });
  const stage: DoneStage = hasPort
    ? 'port'
    : prereg !== undefined && !prereg.includes(TODO_MARK)
      ? 'registration'
      : 'scaffold';
  return {
    stage,
    lines: lines.map((l, i) => ({
      ...l,
      blocking: !l.ok && (stage === 'port' || (stage === 'registration' && i >= preregAt && i < preregEnd)),
    })),
  };
}

export function packDoneCommand(arg: string | undefined, o: DoneOptions = {}, cwd = process.cwd()): number {
  if (!arg) throw new Error('usage: rwa pack done <pack-id> [--base <ref>]');
  const root = findPacksRoot(cwd) ?? boundaryRoot(path.resolve(cwd, arg));
  if (!fs.existsSync(path.join(root, 'packs', arg, 'pack.yaml')))
    throw new Error(`no pack "${arg}" under ${path.join(root, 'packs')}`);
  const { stage, lines } = packDone(root, arg, o);
  console.log(c.bold(`pack ${arg}: definition of done, stage ${stage} (harness/contrib/pack.md)`));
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
