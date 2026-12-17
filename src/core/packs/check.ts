import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { lintRules, parseRuleFile } from '../harness/rules.js';
import { type Freshness, freshness } from '../ledger/freshness.js';
import type { Ledger, LedgerEntry, Surface } from '../ledger/ledger.js';
import { type DerivedOriginal, originalAtJudge } from '../ledger/original.js';
import { currentPortTree, ladderFromProof, proofStatus } from '../ledger/status.js';
import { validateParityReport } from '../schema/validate.js';

/** `originalAtJudge` once per entry and repository: it runs git, and several aliases may ask for the same target. */
const originals = new Map<string, DerivedOriginal>();
function memoOriginal(root: string): (e: LedgerEntry) => DerivedOriginal {
  return (e) => {
    const k = `${root}\u0000${e.key}`;
    if (!originals.has(k)) originals.set(k, originalAtJudge(root, e));
    return originals.get(k) as DerivedOriginal;
  };
}

import {
  boundaryRoot,
  declaredSurfaces,
  type PackManifest,
  type PackStatus,
  parseManifest,
} from './manifest.js';
import { frontmatter, headings, isUrl, links, proseLines } from './markdown.js';

export type Level = 'error' | 'warn';

export interface Finding {
  level: Level;
  code: string;
  message: string;
  file?: string;
}

export interface PackCheckResult {
  dir: string;
  id?: string;
  /** A status still typed in pack.yaml (ignored; present only so tools can say it was ignored). */
  declared?: PackStatus;
  /** What the proof ledger backs today. Never taken from pack.yaml. */
  effective?: PackStatus;
  /** Why the pack is not higher on the ladder. */
  demotions: string[];
  /** Orthogonal flags: `port-changed`, `stale`, `demoted`, `unmaintained`, `archived`. */
  flags: string[];
  /** Version matrix, flakiness and notes behind the flags. */
  freshness?: Freshness;
  /** The ledger entry the status rests on. */
  proof?: {
    entry: string;
    kind: string;
    provenance: string;
    run: string;
    recorded: string;
    streak: number;
    isolation?: string;
    /** The newest proof of each application on each declared surface, primary first (`app` is '' for the first, reference application). */
    applications: {
      app: string;
      surface?: string;
      result: string;
      run: string;
      recorded: string;
      passed?: number;
      total?: number;
      /** Set when an application alias counted this entry here: the name it was recorded under (same original). */
      recordedAs?: string;
    }[];
  };
  /** The surfaces an app pack claims (`surfaces:` in pack.yaml, else the target's natural ones), with what the ledger says of each. */
  surfaces?: {
    surface: string;
    state: 'pass' | 'fail' | 'missing';
    passed?: number;
    total?: number;
    run?: string;
  }[];
  findings: Finding[];
  /** Number of mapping files and how many of them have evidence. */
  mappings: { total: number; withEvidence: number };
  manifest?: PackManifest;
  ok: boolean;
}

export interface CheckOptions {
  /** Clock for the proof age rules (tests). */
  now?: Date;
  /** `rwa pack check --strict`: an app pack whose target has no default surfaces must declare `surfaces:`. */
  strict?: boolean;
  /** The proof ledger. Without one the status is `experimental`: nothing typed in pack.yaml can raise it. */
  ledger?: Ledger;
}

export const TODO_MARK = 'TODO(pack)';
export const PLACEHOLDER_HANDLE = 'your-github-handle';
const WARN_BYTES = 1_000_000;
const MAX_BYTES = 5_000_000;
const SCRIPT_EXT = /\.(sh|bash|zsh|js|mjs|cjs|ts|py|rb|php|ps1|bat|cmd)$/i;
const SCRIPT_OK_DIRS = new Set(['snippets', 'examples']);
export const PERMISSIVE = new Set([
  'mit',
  'apache-2.0',
  'bsd-2-clause',
  'bsd-3-clause',
  'isc',
  'unlicense',
  'cc0-1.0',
  '0bsd',
  'cc-by-4.0',
  'zlib',
  'blueoak-1.0.0',
]);
export const COPYLEFT = /^(a?gpl|lgpl|mpl|epl|cddl|eupl|osl|sspl|busl|cc-by-nc|cc-by-sa|cc-by-nd)/i;

/**
 * A copyleft original is allowed (card contrib.pack.07) when its example folder carries the original's licence: a LICENSE,
 * LICENSE.md or LICENSE.txt in that folder that names the SPDX id. Returns the ids such a file names, lower-case.
 */
export function licenceIdsIn(folder: string): string[] {
  const out: string[] = [];
  for (const n of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const f = path.join(folder, n);
    if (!fs.existsSync(f)) continue;
    for (const w of fs
      .readFileSync(f, 'utf8')
      .toLowerCase()
      .match(/[a-z0-9.+-]+/g) ?? [])
      out.push(w.replace(/\.$/, ''));
  }
  return out;
}

/** The example folders of a pack that may carry a copyleft original's licence: `examples/<name>/` of the pack. */
export function exampleFolders(packDir: string): string[] {
  const ex = path.join(packDir, 'examples');
  if (!fs.existsSync(ex)) return [];
  return fs
    .readdirSync(ex, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(ex, e.name));
}

/** Words and marks the voice rules in docs/packs/STYLE.md rule out. Checked in prose, not in code. */
const BANNED_WORDS = [
  'simply',
  'obviously',
  'seamless',
  'seamlessly',
  'leverage',
  'robust',
  'blazing',
  'effortless',
  'effortlessly',
  'magical',
  'revolutionary',
  'cutting-edge',
  'world-class',
  'delve',
  'unlock',
  'game-changer',
];
const BANNED_RE = new RegExp(`\\b(${BANNED_WORDS.join('|')})\\b`, 'i');

const rel = (dir: string, f: string): string => path.relative(dir, f).split(path.sep).join('/');

function walk(dir: string): { file: string; stat: fs.Stats }[] {
  const out: { file: string; stat: fs.Stats }[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const stat = fs.lstatSync(p);
    out.push({ file: p, stat });
    if (stat.isDirectory()) out.push(...walk(p));
  }
  return out;
}

const within = (root: string, p: string): boolean => {
  const r = path.relative(root, p);
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
};

/** Resolve a path written in pack.yaml: relative only, and it must stay inside the boundary. */
function safePath(dir: string, root: string, p: string): { abs?: string; problem?: string } {
  if (path.isAbsolute(p) || /^[a-z]:[\\/]/i.test(p))
    return { problem: `"${p}" is absolute; use a relative path` };
  const abs = path.resolve(dir, p);
  if (!within(root, abs)) return { problem: `"${p}" leaves the repository` };
  return { abs };
}

export function checkPack(dir: string, opts: CheckOptions = {}): PackCheckResult {
  dir = path.resolve(dir);
  const now = opts.now ?? new Date();
  const findings: Finding[] = [];
  const add = (level: Level, code: string, message: string, file?: string) =>
    findings.push({ level, code, message, file });
  const result: PackCheckResult = {
    dir,
    demotions: [],
    flags: [],
    findings,
    mappings: { total: 0, withEvidence: 0 },
    ok: false,
  };
  const finish = (): PackCheckResult => {
    result.ok = !findings.some((f) => f.level === 'error');
    return result;
  };

  // 1. manifest ---------------------------------------------------------------------------
  const manifestFile = path.join(dir, 'pack.yaml');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    add('error', 'no-pack-dir', `${dir} is not a folder`);
    return finish();
  }
  if (!fs.existsSync(manifestFile)) {
    add('error', 'no-manifest', 'pack.yaml is missing', 'pack.yaml');
    return finish();
  }
  const parsed = parseManifest(fs.readFileSync(manifestFile, 'utf8'));
  if (!parsed.ok) {
    for (const e of parsed.errors) add('error', 'manifest-schema', e, 'pack.yaml');
    return finish();
  }
  const m = parsed.manifest;
  result.manifest = m;
  result.id = m.id;
  result.declared = m.status;
  const root = boundaryRoot(dir);
  if (m.id !== path.basename(dir))
    add('error', 'id-folder', `id "${m.id}" must equal the folder name "${path.basename(dir)}"`, 'pack.yaml');
  if (m.maintainers.includes(PLACEHOLDER_HANDLE))
    add(
      'warn',
      'todo',
      `replace the maintainer placeholder "${PLACEHOLDER_HANDLE}" with your GitHub handle`,
      'pack.yaml',
    );

  // 2. tree: symlinks, size, engine code, logos ---------------------------------------------
  const tree = walk(dir);
  let bytes = 0;
  for (const { file, stat } of tree) {
    const r = rel(dir, file);
    if (stat.isSymbolicLink()) {
      add('error', 'symlink', 'symbolic links are not allowed in a pack', r);
      continue;
    }
    if (!stat.isFile()) continue;
    bytes += stat.size;
    const top = r.split('/')[0];
    if (SCRIPT_EXT.test(r) && !SCRIPT_OK_DIRS.has(top))
      add(
        'error',
        'engine-code',
        'packs hold knowledge, not code: scripts belong in snippets/ or examples/',
        r,
      );
    if (/(^|[-_./])(logo|wordmark|brandmark)([-_.]|$)/i.test(path.basename(r)))
      add('warn', 'logo', 'looks like a logo: packs must not include third-party logos', r);
  }
  if (bytes > MAX_BYTES) add('error', 'too-large', `pack is ${(bytes / 1e6).toFixed(1)} MB; the cap is 5 MB`);
  else if (bytes > WARN_BYTES)
    add('warn', 'large', `pack is ${(bytes / 1e6).toFixed(1)} MB; link big samples instead of copying them`);

  // 3. required files and folders ---------------------------------------------------------
  const skillRel = m.entry?.skill ?? 'SKILL.md';
  // The per-pack AGENTS.md paste-in snippet is deprecated (the kernel that `rwa init` writes replaces it): no longer
  // required, still checked when a pack has one or declares one. Removed after the next release (versioning.md).
  const agentsRel = m.entry?.agents_snippet ?? 'AGENTS.md';
  const agentsWanted = !!m.entry?.agents_snippet || fs.existsSync(path.join(dir, agentsRel));
  const entryFiles: string[] = [];
  for (const [what, r] of [
    ['skill', skillRel],
    ...(agentsWanted ? [['agents snippet', agentsRel]] : []),
  ] as const) {
    const sp = safePath(dir, dir, r);
    if (sp.problem) add('error', 'entry-path', `entry ${what}: ${sp.problem}`, 'pack.yaml');
    else if (!fs.existsSync(sp.abs as string)) add('error', 'missing-file', `${r} is missing`, r);
    else entryFiles.push(r);
  }
  const requiredDirs = ['mappings', 'checklists', 'examples', 'proof'] as const;
  for (const d of requiredDirs) {
    const p = path.join(dir, d);
    if (!fs.existsSync(p) || !fs.statSync(p).isDirectory())
      add('error', 'missing-dir', `${d}/ is missing`, `${d}/`);
  }
  const mdIn = (d: string): string[] =>
    fs.existsSync(path.join(dir, d))
      ? fs
          .readdirSync(path.join(dir, d))
          .filter((f) => f.endsWith('.md'))
          .sort()
      : [];
  const mappingFiles = mdIn('mappings').filter((f) => f !== 'README.md' && !/template/i.test(f));
  if (fs.existsSync(path.join(dir, 'mappings')) && mappingFiles.length === 0)
    add('error', 'no-mappings', 'mappings/ needs at least one mapping file (besides README.md)', 'mappings/');
  if (fs.existsSync(path.join(dir, 'checklists')) && mdIn('checklists').length === 0)
    add('error', 'no-checklists', 'checklists/ needs at least one .md file', 'checklists/');
  const licenceFiles = fs.existsSync(path.join(dir, 'examples'))
    ? fs.readdirSync(path.join(dir, 'examples')).filter((f) => /^licen[cs]e([-_.].*)?$/i.test(f))
    : [];
  if (fs.existsSync(path.join(dir, 'examples'))) {
    if (licenceFiles.length === 0)
      add(
        'error',
        'no-licence-file',
        'examples/ needs a LICENSE file (or LICENSE.md) for the sample code',
        'examples/',
      );
    else if (fs.statSync(path.join(dir, 'examples', licenceFiles[0])).size < 20)
      add('error', 'empty-licence-file', 'the examples licence file is empty', `examples/${licenceFiles[0]}`);
  }
  const posterRel =
    m.entry?.poster ?? (fs.existsSync(path.join(dir, 'poster.json')) ? 'poster.json' : undefined);
  if (posterRel) {
    const sp = safePath(dir, dir, posterRel);
    if (sp.problem) add('error', 'entry-path', `entry poster: ${sp.problem}`, 'pack.yaml');
    else if (!fs.existsSync(sp.abs as string))
      add('error', 'missing-file', `${posterRel} is missing`, posterRel);
    else
      try {
        const j = JSON.parse(fs.readFileSync(sp.abs as string, 'utf8'));
        if (!j || typeof j !== 'object' || typeof j.title !== 'string')
          add('error', 'poster', 'poster.json needs an object with a "title"', posterRel);
        else
          for (const k of ['icon', 'colors', 'badge'])
            if (k in j)
              add(
                'warn',
                'poster',
                `poster.json "${k}" is ignored: posters use the brand kit and numbers from the proof report`,
                posterRel,
              );
      } catch {
        add('error', 'poster', 'poster.json is not valid JSON', posterRel);
      }
  }

  // 4. SKILL.md frontmatter ---------------------------------------------------------------
  if (entryFiles.includes(skillRel)) {
    const text = fs.readFileSync(path.join(dir, skillRel), 'utf8');
    const fm = frontmatter(text);
    let meta: Record<string, unknown> | undefined;
    try {
      meta = fm ? (YAML.parse(fm) as Record<string, unknown>) : undefined;
    } catch {
      meta = undefined;
    }
    if (!meta || typeof meta !== 'object')
      add(
        'error',
        'skill-frontmatter',
        `${skillRel} must start with YAML front matter (name, description)`,
        skillRel,
      );
    else {
      const want = `rewrite-anything-${m.id}`;
      if (meta.name !== want) add('error', 'skill-name', `front matter name must be "${want}"`, skillRel);
      const d = typeof meta.description === 'string' ? meta.description : '';
      if (d.length < 40 || d.length > 1024)
        add('error', 'skill-description', 'front matter description must be 40 to 1024 characters', skillRel);
      else if (!/\buse when\b/i.test(d))
        add('warn', 'style', 'description should say when to use the skill ("Use when ...")', skillRel);
    }
  }
  if (entryFiles.includes(agentsRel) && fs.readFileSync(path.join(dir, agentsRel), 'utf8').trim().length < 20)
    add('error', 'agents-empty', `${agentsRel} is empty`, agentsRel);

  // 5. markdown: links, headings, voice, TODOs ----------------------------------------------
  let todos = 0;
  const mdFiles = tree.filter((t) => t.stat.isFile() && t.file.endsWith('.md')).map((t) => t.file);
  for (const f of mdFiles) {
    const r = rel(dir, f);
    const text = fs.readFileSync(f, 'utf8');
    todos += text.split(TODO_MARK).length - 1;
    for (const l of links(text)) {
      if (l.target.startsWith('#')) continue;
      if (isUrl(l.target)) {
        let ok = false;
        try {
          const u = new URL(l.target);
          ok = u.protocol === 'https:' || u.protocol === 'mailto:';
          if (!ok) add('warn', 'link-scheme', `${l.target} should be https`, `${r}:${l.line}`);
        } catch {
          add('error', 'link-url', `${l.target} is not a valid URL`, `${r}:${l.line}`);
        }
        continue;
      }
      const target = l.target.split('#')[0];
      if (!target) continue;
      const sp = safePath(path.dirname(f), root, target);
      if (sp.problem) add('error', 'link-path', `link ${sp.problem}`, `${r}:${l.line}`);
      else if (!fs.existsSync(sp.abs as string))
        add('error', 'broken-link', `${l.target} does not exist`, `${r}:${l.line}`);
    }
    // the agents snippet is pasted into another file, so it may start at any heading level
    const hs = headings(text);
    const h1 = hs.filter((h) => h.level === 1).length;
    if (hs.length && h1 !== 1 && r !== agentsRel)
      add('warn', 'style', `needs exactly one # heading (found ${h1})`, r);
    for (let i = 1; i < hs.length; i++)
      if (hs[i].level > hs[i - 1].level + 1)
        add(
          'warn',
          'style',
          `heading level jumps from ${hs[i - 1].level} to ${hs[i].level}: "${hs[i].text}"`,
          `${r}:${hs[i].line}`,
        );
    for (const { text: t, line } of proseLines(text)) {
      if (t.includes('—'))
        add('warn', 'style', 'no em dashes: use a full stop, comma or colon', `${r}:${line}`);
      if (/\p{Extended_Pictographic}/u.test(t)) add('warn', 'style', 'no emoji in packs', `${r}:${line}`);
      const b = BANNED_RE.exec(t);
      if (b) add('warn', 'style', `avoid "${b[1]}": say what the thing does instead`, `${r}:${line}`);
      if (/!\s*$/.test(t) && !/^\s*!?\[/.test(t))
        add('warn', 'style', 'no exclamation marks', `${r}:${line}`);
    }
  }
  for (const f of ['pack.yaml', 'poster.json']) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) todos += fs.readFileSync(p, 'utf8').split(TODO_MARK).length - 1;
  }
  if (todos > 0) add('warn', 'todo', `${todos} ${TODO_MARK} marker(s) left: finish them or delete the lines`);

  // 6. evidence per mapping ---------------------------------------------------------------
  // mappings/README.md is the index: every mapping file has a row linking the file and at least one evidence link.
  const idxPath = path.join(dir, 'mappings', 'README.md');
  const idxRows = fs.existsSync(idxPath) ? fs.readFileSync(idxPath, 'utf8').split('\n') : [];
  result.mappings.total = mappingFiles.length;
  const missingEvidence: string[] = [];
  for (const f of mappingFiles) {
    const row = idxRows.find((r) => r.trim().startsWith('|') && r.includes(`](${f})`));
    const evidence = row ? links(row).filter((l) => l.target.split('#')[0] !== f) : [];
    if (evidence.length > 0) result.mappings.withEvidence++;
    else missingEvidence.push(f);
  }
  if (missingEvidence.length)
    add(
      'warn',
      'evidence',
      `no evidence link in mappings/README.md for: ${missingEvidence.join(', ')} (a proof run, a sample port or an upstream doc)`,
      'mappings/README.md',
    );

  // 6b. rules: the rule format of docs/rules/STYLE.md (`rwa rules lint`) --------------------
  const listed = m.rules?.files ?? [];
  for (const f of listed)
    if (!fs.existsSync(path.join(dir, f)))
      add('error', 'rules-file', `rules.files lists ${f}, which does not exist`, 'pack.yaml');
  const ruleRels = (
    listed.length
      ? listed
      : ['mappings', 'checklists'].flatMap((sub) =>
          fs.existsSync(path.join(dir, sub))
            ? fs
                .readdirSync(path.join(dir, sub))
                .filter((f) => f.endsWith('.md'))
                .map((f) => `${sub}/${f}`)
            : [],
        )
  ).filter((f) => fs.existsSync(path.join(dir, f)));
  // parsed as packs/<id>/... so ids get the pack namespace wherever the folder is
  const parsedRules = ruleRels
    .map((f) => parseRuleFile(fs.readFileSync(path.join(dir, f), 'utf8'), f, `packs/${m.id}/${f}`))
    .filter((x): x is NonNullable<typeof x> => !!x);
  // rule errors only: rule warnings (rwa rules lint) are advice and would fail --strict
  for (const i of lintRules(parsedRules).filter((x) => x.severity === 'error'))
    add('error', `rules:${i.code}`, `${i.rule ? `${i.rule}: ` : ''}${i.message}`, `${i.file}:${i.line}`);
  for (const e of m.evals ?? [])
    if (!fs.existsSync(path.resolve(root, e)) && !fs.existsSync(path.resolve(dir, e)))
      add('warn', 'evals', `evals lists ${e}, which does not exist`, 'pack.yaml');

  // 7. examples licence -------------------------------------------------------------------
  const lic = m.examples.licence;
  const parts = lic.split(/ (?:and|or|with) /i);
  // a copyleft part is allowed only for an example folder that carries that licence (a port of a copyleft original)
  const carried = new Set(exampleFolders(dir).flatMap(licenceIdsIn));
  const uncarried = parts.filter((p) => COPYLEFT.test(p) && !carried.has(p.toLowerCase()));
  if (uncarried.length)
    add(
      'error',
      'licence-copyleft',
      `sample licence "${lic}" is copyleft (${uncarried.join(', ')}): samples must be permissive, unless the example folder that ports a copyleft original carries that licence in its own LICENSE file (card contrib.pack.07)`,
      'pack.yaml',
    );
  else if (parts.some((p) => COPYLEFT.test(p))) {
    // carried: no finding
  } else if (lic === 'NOASSERTION')
    add('warn', 'licence', 'examples.licence is not decided yet (NOASSERTION)', 'pack.yaml');
  else if (!lic.split(/ (?:and|or|with) /i).every((p) => PERMISSIVE.has(p.toLowerCase())))
    add(
      'warn',
      'licence',
      `"${lic}" is not on the permissive list: a maintainer will review it`,
      'pack.yaml',
    );

  // 7b. which web proof is the first application ---------------------------------------------
  // The first application's proof has no `app`; every later application names itself (docs/proof-ledger.md). A first
  // application recorded with `app` leaves the pack without a first-application entry, and the showcase check then compares the
  // pack's report with whichever application ran last.
  const webProofs: { file: string; app?: string }[] = [];
  for (const folder of exampleFolders(dir)) {
    const file = path.join(folder, 'web-proof.json');
    if (!fs.existsSync(file)) continue;
    try {
      const app = (JSON.parse(fs.readFileSync(file, 'utf8')) as { app?: unknown }).app;
      webProofs.push({ file: rel(dir, file), app: typeof app === 'string' && app !== '' ? app : undefined });
    } catch {
      // an unreadable web-proof.json is reported by the web proof's own check
    }
  }
  if (webProofs.length) {
    const first = webProofs.filter((w) => w.app === undefined);
    if (first.length === 0)
      add(
        'error',
        'first-application',
        `every web proof sets "app" (${webProofs.map((w) => `${w.file}: ${w.app}`).join(', ')}): the first application's proof has no "app", only a later application sets one (docs/proof-ledger.md)`,
        webProofs[0].file,
      );
    else if (first.length > 1)
      add(
        'error',
        'first-application',
        `${first.length} web proofs have no "app" (${first.map((w) => w.file).join(', ')}): only the first application leaves it out; give every later application its own "app"`,
        first[1].file,
      );
    const seen = new Map<string, string>();
    for (const w of webProofs) {
      if (w.app === undefined) continue;
      const other = seen.get(w.app);
      if (other)
        add('error', 'first-application', `"app": "${w.app}" is set by both ${other} and ${w.file}`, w.file);
      else seen.set(w.app, w.file);
    }
  }

  // 8. proof and status ladder --------------------------------------------------------------
  // The status comes from the proof ledger only. The committed showcase report (proof.report) is checked as a
  // link; typed status or CI fields are ignored with a warning.
  const proof = m.proof ?? {};
  if (proof.report) {
    const sp = safePath(dir, root, proof.report);
    if (sp.problem) add('error', 'proof-path', `proof.report ${sp.problem}`, 'pack.yaml');
    else if (!fs.existsSync(sp.abs as string))
      add('error', 'proof-missing', `proof.report ${proof.report} does not exist`, 'pack.yaml');
    else {
      try {
        const rep = JSON.parse(fs.readFileSync(sp.abs as string, 'utf8'));
        const errs = validateParityReport(rep);
        if (errs.length)
          add('warn', 'proof-invalid', `proof report is not a valid v0 report: ${errs[0]}`, proof.report);
      } catch {
        add('warn', 'proof-invalid', 'proof report is not valid JSON', proof.report);
      }
    }
  }
  if (proof.board) {
    const sp = safePath(dir, root, proof.board);
    if (sp.problem) add('error', 'proof-path', `proof.board ${sp.problem}`, 'pack.yaml');
    else if (!fs.existsSync(sp.abs as string))
      add('error', 'proof-missing', `proof.board ${proof.board} does not exist`, 'pack.yaml');
  }
  const typed: string[] = [];
  if (m.status !== undefined) typed.push('status');
  if (proof.reproduced_in_ci !== undefined) typed.push('proof.reproduced_in_ci');
  if (proof.ci_run !== undefined) typed.push('proof.ci_run');
  if (typed.length)
    add(
      'warn',
      'typed-status',
      `${typed.join(', ')} in pack.yaml ${typed.length > 1 ? 'are' : 'is'} ignored: the status is computed from the proof ledger (docs/proof-ledger.md); delete ${typed.length > 1 ? 'them' : 'it'}`,
      'pack.yaml',
    );

  const surfaces = declaredSurfaces(m);
  if (opts.strict && m.mode === 'app' && surfaces.length === 0)
    add(
      'error',
      'surfaces-required',
      "this app pack's target has no default surfaces: add `surfaces: [ios, android]` (or one, or web, or [web, api] for a full-stack pack) to pack.yaml; without it no surface decides the status, so strict check does not let the pack be verified",
      'pack.yaml',
    );
  if (
    m.mode === 'app' &&
    m.to.platform &&
    ['ios', 'android', 'web'].includes(m.to.platform) &&
    !surfaces.includes(m.to.platform as Surface)
  )
    add(
      'error',
      'surfaces-target',
      `to.platform is ${m.to.platform} but \`surfaces\` does not list it: a pack cannot claim a surface it does not target`,
      'pack.yaml',
    );
  const ps = proofStatus(
    opts.ledger,
    m.id,
    now,
    currentPortTree(root, m.id),
    surfaces,
    m.applicationAliases ?? {},
    memoOriginal(root),
  );
  for (const e of ps.aliasErrors) add('error', 'application-alias', `applicationAliases: ${e}`, 'pack.yaml');
  const hardErrors = findings.filter((f) => f.level === 'error').length;
  const gaps: string[] = [...ps.reasons];
  if (result.mappings.withEvidence < result.mappings.total) gaps.push('some mappings have no evidence');
  if (todos > 0) gaps.push(`${todos} ${TODO_MARK} marker(s) left`);
  if (lic === 'NOASSERTION') gaps.push('examples.licence is not decided');
  if (hardErrors > 0) gaps.push(`${hardErrors} error(s) in this check`);
  const ladder = ladderFromProof(ps, m.maintainers.length);

  let effective: PackStatus = 'experimental';
  if (gaps.length === 0) effective = ladder.stable ? 'stable' : 'verified';
  result.demotions = gaps.length ? gaps : effective === 'verified' ? ladder.stableGaps : [];
  if (ps.portChanged) result.flags.push('port-changed');
  if (ps.cancelled.length) result.flags.push('cancelled');
  const fr = freshness(opts.ledger, m.id, now);
  result.flags.push(...fr.flags);
  result.freshness = fr;
  if (ps.entry)
    result.proof = {
      entry: ps.entry.key,
      kind: ps.entry.meta.kind,
      provenance: ps.entry.meta.provenance,
      run: ps.entry.meta.run.url,
      recorded: ps.entry.meta.recorded,
      streak: ps.streak,
      isolation: ps.entry.meta.isolation,
      applications: ps.apps.map((a) => {
        const sum = (a.entry.report as { summary?: { pass?: number; total?: number } } | undefined)?.summary;
        return {
          app: a.app,
          surface: a.surface,
          result: a.entry.meta.result,
          run: a.entry.meta.run.url,
          recorded: a.entry.meta.recorded,
          passed: sum?.pass,
          total: sum?.total,
          ...(a.recordedAs !== undefined ? { recordedAs: a.recordedAs } : {}),
        };
      }),
    };
  if (surfaces.length)
    result.surfaces = surfaces.map((surface) => {
      // The first application's newest proof on this surface (the one the line shows), else any application's failing one.
      const mine = ps.apps.filter((a) => a.surface === surface);
      const miss = ps.missing.some((x) => x.surface === surface);
      const worst = mine.find((a) => !a.passing) ?? mine[0];
      if (!worst || (miss && mine.length === 0)) return { surface, state: 'missing' as const };
      const sum = (worst.entry.report as { summary?: { pass?: number; total?: number } } | undefined)
        ?.summary;
      return {
        surface,
        state: miss || !worst.passing ? ('fail' as const) : ('pass' as const),
        passed: sum?.pass,
        total: sum?.total,
        run: worst.entry.meta.run.url,
      };
    });
  result.effective = effective;
  if (m.status && m.status !== effective && m.status !== 'experimental')
    add(
      'warn',
      'status-demoted',
      `pack.yaml says ${m.status}, the ledger backs ${effective}: ${result.demotions.join('; ')}`,
      'pack.yaml',
    );
  return finish();
}

/** Single source of truth for "what status does this pack get today" (catalog, packaging, assess). */
export const effectiveStatus = (dir: string, opts?: CheckOptions): PackStatus | undefined =>
  checkPack(dir, opts).effective;

export const isShipped = (s: PackStatus | undefined): boolean => s === 'verified' || s === 'stable';
