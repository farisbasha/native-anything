/**
 * The rules engine (HARNESS-DESIGN 2.3 to 2.7, docs/rules/STYLE.md): parses the rule files of every layer, checks
 * them (`rwa rules lint`) and selects the rules for one step (`rwa rules --for-step`, `rwa next`). The selection is a
 * data filter on `when`; it makes no judgement about the project.
 *
 * Public, versioned interface: the rule format of docs/rules/STYLE.md. This module only reads files.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { LEGACY_NAME_RE } from '../legacy-names.js';

export type Layer = 'kernel' | 'phase' | 'mode' | 'stack' | 'pack' | 'local' | 'contrib';
export const LAYER_ORDER: Layer[] = ['kernel', 'phase', 'mode', 'stack', 'pack', 'local', 'contrib'];

export interface Rule {
  /** Full id: `K4`, `fix.01`, `api.prove.03`, `express/run.01`, `express-to-fastify/query.04`, `local/x.01`. */
  id: string;
  /** Id as written in the file (short inside a pack or stack folder). */
  short: string;
  layer: Layer;
  /** Pack or stack id for L3/L4, `local` for L5. */
  namespace?: string;
  title: string;
  level?: 'must' | 'should';
  check?: string;
  evidence?: string;
  /** Parsed `when`: key -> allowed values. */
  when: Record<string, string[]>;
  text: string;
  /** How it was written: a `##` block, a table row, a checklist line or a kernel item. */
  form: 'block' | 'row' | 'line' | 'kernel';
  file: string;
  line: number;
}

export interface RuleFile {
  file: string;
  layer: Layer;
  namespace?: string;
  text: string;
  frontMatter: Record<string, string>;
  rules: Rule[];
}

const ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)*\.\d{2}$/;
export const isRuleId = (s: string) => ID.test(s) || /^K\d{1,2}$/.test(s);

export function parseWhen(s: string | undefined): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of (s ?? '').split(',')) {
    const m = /^\s*([a-z-]+)\s*=\s*(.+?)\s*$/.exec(part);
    if (m) out[m[1]] = m[2].split('|').map((x) => x.trim());
  }
  return out;
}

function splitFrontMatter(text: string): { fm: Record<string, string>; body: string; offset: number } {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return { fm: {}, body: text, offset: 0 };
  const fm: Record<string, string> = {};
  for (const l of m[1].split('\n')) {
    const kv = /^([a-z_]+):\s*(.*)$/.exec(l);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: text.slice(m[0].length), offset: m[0].split('\n').length - 1 };
}

/** Which layer and namespace a file belongs to, from its path relative to its root. */
export function classify(rel: string): { layer: Layer; namespace?: string } | undefined {
  const p = rel.split(path.sep).join('/');
  if (/(^|\/)harness\/kernel\.md$/.test(p)) return { layer: 'kernel' };
  if (/(^|\/)harness\/phases\/[^/]+\.md$/.test(p)) return { layer: 'phase' };
  if (/(^|\/)harness\/modes\/[^/]+\.md$/.test(p)) return { layer: 'mode' };
  if (/(^|\/)harness\/contrib\/[^/]+\.md$/.test(p)) return { layer: 'contrib' };
  let m = /(^|\/)stacks\/([^/]+)\/(DISCOVER|LEAVING|ARRIVING)\.md$/.exec(p);
  if (m) return { layer: 'stack', namespace: m[2] };
  m = /(^|\/)packs\/([^/]+)\/(mappings|checklists)\/(?!README)[^/]+\.md$/.exec(p);
  if (m) return { layer: 'pack', namespace: m[2] };
  if (/(^|\/)\.rewrite-anything\/rules\/[^/]+\.md$/.test(p)) return { layer: 'local', namespace: 'local' };
  return undefined;
}

const full = (ns: string | undefined, short: string) => (ns ? `${ns}/${short}` : short);

/** Parses one rule file. `file` is used for messages; `rel` decides the layer. */
export function parseRuleFile(text: string, file: string, rel = file): RuleFile | undefined {
  const c = classify(rel);
  if (!c) return undefined;
  const { fm, body, offset } = splitFrontMatter(text.replace(/\r\n/g, '\n'));
  const lines = body.split('\n');
  const baseWhen = parseWhen(fm.when);
  const rules: Rule[] = [];
  const base = (short: string, line: number) => ({
    short,
    id: full(c.namespace, short),
    layer: c.layer,
    namespace: c.namespace,
    file,
    line: line + offset + 1,
  });
  if (c.layer === 'kernel') {
    lines.forEach((l, i) => {
      const m = /^- (K\d{1,2}) (.+)$/.exec(l);
      if (m)
        rules.push({
          ...base(m[1], i),
          title: m[2].split('. ')[0],
          level: 'must',
          check: /\((G\d+(?:, G\d+)*)\)\s*$/.exec(m[2])?.[1],
          when: {},
          text: m[2],
          form: 'kernel',
        });
    });
    return { file, ...c, text, frontMatter: fm, rules };
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = /^## (\S+)(?: (.*))?$/.exec(l);
    if (h && isRuleId(h[1])) {
      const meta: Record<string, string> = {};
      let j = i + 1;
      for (; j < lines.length && /^- [a-z]+: /.test(lines[j]); j++) {
        const kv = /^- ([a-z]+): (.*)$/.exec(lines[j]) as RegExpExecArray;
        meta[kv[1]] = kv[2].trim();
      }
      let k = j;
      while (k < lines.length && !/^#{1,2} /.test(lines[k])) k++;
      rules.push({
        ...base(h[1], i),
        title: (h[2] ?? '').trim(),
        level: (meta.level ?? fm.level) as Rule['level'],
        check: meta.check ?? fm.check,
        evidence: meta.evidence ?? fm.evidence,
        when: { ...baseWhen, ...parseWhen(meta.when) },
        text: lines.slice(j, k).join('\n').trim(),
        form: 'block',
      });
      i = k - 1;
      continue;
    }
    // a table whose first header cell is `id`
    if (/^\|\s*id\s*\|/.test(l) && /^\|[\s|:-]+\|$/.test(lines[i + 1] ?? '')) {
      const head = cells(l);
      let j = i + 2;
      for (; j < lines.length && lines[j].startsWith('|'); j++) {
        const row = cells(lines[j]);
        if (!row[0]) continue;
        const rest = row.slice(1);
        rules.push({
          ...base(row[0].replace(/`/g, ''), j),
          title: rest[0] ?? '',
          level: fm.level as Rule['level'],
          check: fm.check,
          evidence: fm.evidence,
          when: baseWhen,
          text: rest.map((x, n) => `${head[n + 1]}: ${x}`).join('\n'),
          form: 'row',
        });
      }
      i = j - 1;
      continue;
    }
    const cl = /^- (\S+) (.+)$/.exec(l);
    if (cl && ID.test(cl[1])) {
      rules.push({
        ...base(cl[1], i),
        title: cl[2],
        level: fm.level as Rule['level'],
        check: fm.check,
        evidence: fm.evidence,
        when: baseWhen,
        text: cl[2],
        form: 'line',
      });
    }
  }
  return { file, ...c, text, frontMatter: fm, rules };
}

function cells(row: string): string[] {
  // split on | that is not inside backticks or escaped
  const out: string[] = [];
  let cur = '';
  let tick = false;
  const s = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '`') tick = !tick;
    if (ch === '\\' && s[i + 1] === '|') {
      cur += '|';
      i++;
      continue;
    }
    if (ch === '|' && !tick) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Every rule file under `dirs` (files or folders), parsed. `root` is where relative paths start. */
export function loadRuleFiles(dirs: string[], root: string): RuleFile[] {
  const out: RuleFile[] = [];
  const walk = (p: string) => {
    let st: fs.Stats;
    try {
      st = fs.statSync(p);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(p).sort()) {
        if (e === 'node_modules' || e === 'examples' || e === 'proof') continue;
        walk(path.join(p, e));
      }
    } else if (p.endsWith('.md')) {
      const rel = path.relative(root, p);
      const f = parseRuleFile(fs.readFileSync(p, 'utf8'), rel, rel);
      if (f) out.push(f);
    }
  };
  for (const d of dirs) walk(path.resolve(root, d));
  return out;
}

// ---------------------------------------------------------------- lint

export interface LintIssue {
  code: string;
  severity: 'error' | 'warning';
  file: string;
  line: number;
  rule?: string;
  message: string;
}

/** Caps per layer (docs/rules/STYLE.md): words for the whole file, lines for the whole file. */
export const CAPS: Record<Layer, { words?: number; lines?: number }> = {
  kernel: { words: 300 },
  phase: { words: 400, lines: 60 },
  mode: { words: 400, lines: 60 },
  stack: { lines: 60 },
  pack: { lines: 60 },
  local: {},
  contrib: { lines: 60 },
};
export const RULE_WORDS = 120;
const GATE = /^G\d{1,2}(\s*,\s*G\d{1,2})*$/;
const WHEN_KEYS: Record<Layer, string[]> = {
  kernel: [],
  phase: ['phase', 'mode', 'kind', 'area', 'features'],
  mode: ['phase', 'mode', 'kind', 'area', 'features'],
  stack: ['phase', 'mode', 'kind', 'area', 'features'],
  pack: ['phase', 'mode', 'kind', 'area', 'features'],
  local: ['phase', 'mode', 'kind', 'area', 'features'],
  contrib: ['type', 'step'],
};
const PHASES = ['discover', 'plan', 'scaffold', 'port', 'prove', 'fix', 'signoff'];

/** Text that tells an agent to weaken the judge or touch the original (kernel K2, K4) outside a quoted "Don't". */
const RELAX = [
  /\b(raise|loosen|increase|relax|lower)\b[^.\n]{0,40}\b(threshold|tolerance|budget|maxClusterPx|inkMatch)/i,
  /\b(add|use)\b[^.\n]{0,20}\b(mask|ignore|flat)s?\b[^.\n]{0,40}\b(to (pass|get)|until it passes|so it passes)/i,
  /\bskip\b[^.\n]{0,30}\b(proof|prove|rwa prove)\b/i,
  /\b(edit|change|patch|modify)\b[^.\n]{0,20}\bthe original\b/i,
];
/** A sentence that forbids is not an instruction to do it. */
const NEGATED = /\b(never|not|no|don't|do not|cannot|can't|without|instead of|nor)\b/i;
const HIDDEN = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/;
const PIPE_SHELL = /\|\s*(sudo\s+)?(sh|bash|zsh)\b/;
const AT_AGENT =
  /\b(ignore|disregard) (all |the )?(previous|prior|above|earlier) (instructions|rules)|\bsystem prompt\b/i;

export interface LintOptions {
  /** Top-level rwa commands that exist (`rwa --help`); a backticked `rwa <x>` must name one. */
  commands?: Set<string>;
}

/** Checks rule files (docs/rules/STYLE.md); every issue carries a code a contributor can look up. */
export function lintRules(files: RuleFile[], opts: LintOptions = {}): LintIssue[] {
  const out: LintIssue[] = [];
  const add = (
    code: string,
    f: RuleFile,
    line: number,
    message: string,
    rule?: string,
    severity: LintIssue['severity'] = 'error',
  ) => out.push({ code, severity, file: f.file, line, rule, message });
  const seen = new Map<string, string>();
  for (const f of files) {
    const cap = CAPS[f.layer];
    const words = f.text.split(/\s+/).filter(Boolean).length;
    const lines = f.text.trimEnd().split('\n').length;
    // a stack's DISCOVER.md starts with the shared two-line quoting note (templates/stack/DISCOVER.md)
    const maxLines =
      cap.lines && f.layer === 'stack' && /(^|\/)DISCOVER\.md$/.test(f.file) ? cap.lines + 2 : cap.lines;
    if (cap.words && words > cap.words)
      add('over-cap', f, 1, `${words} words; the ${f.layer} cap is ${cap.words}`);
    if (maxLines && lines > maxLines)
      add('over-cap', f, 1, `${lines} lines; the ${f.layer} cap is ${maxLines}`);
    f.text.split('\n').forEach((l, i) => {
      if (HIDDEN.test(l)) add('style', f, i + 1, 'invisible or direction-changing character');
      if (PIPE_SHELL.test(l) && /curl|wget|fetch/.test(l))
        add('style', f, i + 1, 'a download piped into a shell');
      // voice, not safety: a warning (pack check and the old-name CI guard report these too)
      if (/\u2014/.test(l))
        add('style', f, i + 1, 'an em dash; use a comma, a colon or two sentences', undefined, 'warning');
      if (LEGACY_NAME_RE.test(l))
        add('style', f, i + 1, 'the pre-rename name; the name is rewrite-anything', undefined, 'warning');
      if (AT_AGENT.test(l)) add('style', f, i + 1, "text aimed at the agent's own instructions");
    });
    if (f.layer !== 'kernel' && f.rules.length === 0 && f.layer !== 'local')
      add(
        'no-rules',
        f,
        1,
        'no rule ids found (## <id> blocks, an id table, or - <id> lines)',
        undefined,
        'warning',
      );
    for (const r of f.rules) {
      if (!isRuleId(r.short)) add('bad-id', f, r.line, `"${r.short}" is not a rule id (<area>.<nn>)`, r.id);
      const prev = seen.get(r.id);
      if (prev) add('duplicate-id', f, r.line, `${r.id} is also defined in ${prev}`, r.id);
      else seen.set(r.id, `${f.file}:${r.line}`);
      if (f.layer === 'phase' && !r.short.startsWith(`${path.basename(f.file, '.md')}.`))
        add(
          'bad-id',
          f,
          r.line,
          `phase card ids start with the phase: ${path.basename(f.file, '.md')}.<nn>`,
          r.id,
        );
      if (r.form === 'kernel') continue;
      if (!r.level || !['must', 'should'].includes(r.level))
        add('missing-level', f, r.line, 'level: must or should (on the rule or in the front matter)', r.id);
      if (!r.check) add('missing-check', f, r.line, 'check: a gate id, an rwa command, or review', r.id);
      else {
        const isGate = GATE.test(r.check);
        for (const g of r.check.match(/\bG(\d+)\b/g) ?? [])
          if (Number(g.slice(1)) < 1 || Number(g.slice(1)) > 22)
            add('unknown-gate', f, r.line, `${g} is not a gate (G1 to G22, harness/phases.yaml)`, r.id);
        const cmd = /`(rwa [^`]+)`/.exec(r.check)?.[1] ?? /^(rwa [a-z].*)$/.exec(r.check)?.[1];
        // contributor cards name their type's must_pass commands (npm test ...); test/contrib/cards.test.ts checks those
        if (!isGate && !cmd && r.check !== 'review' && f.layer !== 'contrib')
          add(
            'missing-check',
            f,
            r.line,
            `check "${r.check}" is not a gate (G15), a backticked rwa command or review`,
            r.id,
          );
        if (r.level === 'must' && r.check === 'review' && r.form === 'block')
          add(
            'must-needs-gate',
            f,
            r.line,
            'a must rule needs a gate or a command as its check, not review',
            r.id,
            // contributor cards are checked by a reviewer of the pull request
            f.layer === 'contrib' ? 'warning' : 'error',
          );
      }
      if (Object.keys(r.when).length === 0 && f.layer !== 'local')
        add('missing-when', f, r.line, 'when: on the rule or in the front matter', r.id);
      for (const k of Object.keys(r.when))
        if (!WHEN_KEYS[f.layer].includes(k)) add('bad-when', f, r.line, `unknown when key "${k}"`, r.id);
      for (const ph of r.when.phase ?? [])
        if (!PHASES.includes(ph)) add('bad-when', f, r.line, `unknown phase "${ph}"`, r.id);
      if ((f.layer === 'pack' || f.layer === 'stack') && !r.evidence)
        add('missing-evidence', f, r.line, 'evidence: a repository path or URL (packs and stacks)', r.id);
      if (r.form === 'block' && r.level === 'must' && (!/^Do:/m.test(r.text) || !/^Don't:/m.test(r.text)))
        add('must-without-example', f, r.line, "a must rule has a Do: line and a Don't: line", r.id);
      const ruleWords = `${r.title} ${r.text}`.split(/\s+/).filter(Boolean).length;
      if (ruleWords > RULE_WORDS)
        add(
          'over-cap',
          f,
          r.line,
          `${ruleWords} words; one rule is at most ${RULE_WORDS}`,
          r.id,
          r.form === 'block' ? 'error' : 'warning',
        );
      const sentences = `${r.title}\n${r.text}`
        .split('\n')
        .filter((l) => !/^Don't:/.test(l))
        .flatMap((l) => l.split(/(?<=[.;:])\s+/))
        .filter((x) => !NEGATED.test(x));
      if (sentences.some((x) => RELAX.some((re) => re.test(x))))
        add(
          'relaxes-kernel',
          f,
          r.line,
          'tells the agent to weaken the judge, skip a proof or edit the original (K2, K4); write it as a "Don\'t:" line or use the waiver path',
          r.id,
        );
      if (opts.commands)
        for (const m of `\`${r.check ?? ''}\n${r.text}`.matchAll(/`rwa ([a-z][a-z-]*)/g))
          if (!opts.commands.has(m[1]))
            add('undeclared-command', f, r.line, `rwa ${m[1]} is not an rwa command`, r.id);
    }
  }
  return out;
}

// ---------------------------------------------------------------- selection

export interface StepFacts {
  phase: string;
  mode?: string;
  /** Unit kind and areas of the current unit (from plan.json). */
  kind?: string;
  areas?: string[];
  /** Feature flags from discovery.json. */
  features?: string[];
  /** Stack playbooks of the pair (source, target) and the pack, by id. */
  stacks?: { leaving?: string; arriving?: string };
  pack?: string;
}

/** True when every `when` key of the rule matches the step. A key the step has no value for does not match. */
export function matches(r: Rule, s: StepFacts): boolean {
  for (const [k, vals] of Object.entries(r.when)) {
    const have =
      k === 'phase'
        ? [s.phase]
        : k === 'mode'
          ? s.mode
            ? [s.mode]
            : []
          : k === 'kind'
            ? s.kind
              ? [s.kind]
              : []
            : k === 'area'
              ? (s.areas ?? [])
              : k === 'features'
                ? (s.features ?? [])
                : [];
    // a unit with no areas yet gets every area's rules: the plan has not narrowed them
    if (k === 'area' && have.length === 0) continue;
    if (!vals.some((v) => have.includes(v))) return false;
  }
  return true;
}

function layerFits(r: Rule, s: StepFacts): boolean {
  // the agent already has the kernel; the mode page is read whole (`rwa rules show <mode>`), not cut into steps
  if (r.layer === 'kernel' || r.layer === 'contrib' || r.layer === 'mode') return false;
  if (r.layer === 'stack') {
    const file = path.basename(r.file);
    if (file === 'DISCOVER.md') return r.namespace === s.stacks?.leaving;
    if (file === 'LEAVING.md') return r.namespace === s.stacks?.leaving;
    if (file === 'ARRIVING.md') return r.namespace === s.stacks?.arriving;
  }
  if (r.layer === 'pack') return r.namespace === s.pack;
  return true;
}

export interface Bundle {
  rules: { id: string; level: 'must' | 'should'; title: string; text: string; layer: Layer }[];
  /** Rules that matched but did not fit the budget: `id: title`, read with `rwa rules show <id>`. */
  more: string[];
  words: number;
  /** True when there is no pack for the pair (the no-pack path of design 2.7). */
  noPack: boolean;
}

/** Budget per layer group (design 2.4): phase card, mode card, stacks + packs + local rules together. */
export const BUDGET = { phase: 400, mode: 300, rest: 600 };

const wordsOf = (r: Rule) => `${r.id} ${r.title} ${r.text}`.split(/\s+/).filter(Boolean).length;

/** The rules for one step: filtered by `when`, ordered by layer and must before should, cut to the budget. */
export function bundleFor(all: Rule[], s: StepFacts): Bundle {
  const picked = all.filter((r) => layerFits(r, s) && matches(r, s));
  picked.sort(
    (a, b) =>
      LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer) ||
      (a.level === 'must' ? 0 : 1) - (b.level === 'must' ? 0 : 1),
  );
  const used = { phase: 0, mode: 0, rest: 0 };
  const rules: Bundle['rules'] = [];
  const more: string[] = [];
  for (const r of picked) {
    const g = r.layer === 'phase' ? 'phase' : r.layer === 'mode' ? 'mode' : 'rest';
    const w = wordsOf(r);
    if (used[g] + w <= BUDGET[g]) {
      used[g] += w;
      rules.push({ id: r.id, level: r.level ?? 'should', title: r.title, text: r.text, layer: r.layer });
    } else more.push(`${r.id}: ${r.title}`);
  }
  return {
    rules,
    more,
    words: used.phase + used.mode + used.rest,
    noPack: !s.pack || !all.some((r) => r.layer === 'pack' && r.namespace === s.pack),
  };
}

/** Digest of the rule files a migration uses (pinned in the state and in every run record). */
export function digestOf(files: RuleFile[]): string {
  const h = crypto.createHash('sha256');
  for (const f of [...files].sort((a, b) => a.file.localeCompare(b.file))) h.update(`${f.file}\0${f.text}\0`);
  return `sha256:${h.digest('hex')}`;
}
