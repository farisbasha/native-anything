import fs from 'node:fs';
import path from 'node:path';

import { playbookFor } from '../discover/playbooks.js';
import { appendEvent, lastOf } from './journal.js';
import { harnessDir, harnessFile, proofsDir, readJson } from './layout.js';
import { HarnessError } from './loop.js';
import type { RulesFor, StepRules } from './next.js';
import {
  type Bundle,
  bundleFor,
  digestOf,
  loadRuleFiles,
  parseRuleFile,
  type RuleFile,
  type StepFacts,
} from './rules.js';
import { type Context, loadContext } from './state.js';

/** The package (or repository checkout) root: it holds harness/, stacks/ and packs/ (or dist/packs/). */
export const packageRoot = () => path.resolve(import.meta.dirname, '../../../..');

/** Pack id from `express-to-fastify@0.3.0` or a path. */
export const packId = (p: string | undefined) => (p ? path.basename(p).replace(/@.*$/, '') : undefined);

/**
 * Every rule file a migration can use, in the lookup order of design 2.7: the project's local rules, the pinned pack
 * copy (`.rewrite-anything/pack/`), then the installed package (harness/, stacks/, the pack).
 */
export function migrationRuleFiles(root: string, pack?: string): RuleFile[] {
  const pkg = packageRoot();
  const files: RuleFile[] = [];
  files.push(...loadRuleFiles([path.join(harnessDir(root), 'rules')], root));
  // a pinned copy: `rwa start --pack` (.rewrite-anything/pack/) or `rwa init --pack` (.rewrite-anything/packs/<id>/)
  const pinned =
    [path.join(harnessDir(root), 'pack'), path.join(harnessDir(root), 'packs', pack ?? '-')].find((d) =>
      fs.existsSync(path.join(d, 'pack.yaml')),
    ) ?? path.join(harnessDir(root), 'pack');
  if (pack && fs.existsSync(path.join(pinned, 'pack.yaml'))) {
    for (const sub of ['mappings', 'checklists']) {
      const d = path.join(pinned, sub);
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d).sort())
        if (f.endsWith('.md')) {
          const rel = `packs/${pack}/${sub}/${f}`;
          const parsed = parseRuleFile(
            fs.readFileSync(path.join(d, f), 'utf8'),
            path.relative(root, path.join(d, f)),
            rel,
          );
          if (parsed) files.push(parsed);
        }
    }
  } else if (pack) {
    const dir = fs.existsSync(path.join(pkg, 'packs', pack)) ? 'packs' : path.join('dist', 'packs');
    files.push(...loadRuleFiles([path.join(dir, pack)], pkg));
  }
  files.push(...loadRuleFiles(['harness/kernel.md', 'harness/phases', 'harness/modes', 'stacks'], pkg));
  return files;
}

/** The facts the `when` filter uses for the current step: from the plan, discovery.json and `rwa start`. */
export function stepFacts(ctx: Context, phase: string, unit?: string): StepFacts {
  const plan = ctx.plan;
  const started = ctx.events.find((e) => e.type === 'migration-started');
  const pack = packId(plan?.pack ?? (started?.data.pack as string | undefined));
  let disc: { stacks?: { dir?: string; frameworkId?: string; features?: string[] }[] } = {};
  try {
    disc = readJson(harnessFile(ctx.root, 'discovery')) as typeof disc;
  } catch {
    disc = {};
  }
  const orig = new Set(plan?.original?.dirs ?? []);
  const from = (disc.stacks ?? []).find((s) => !orig.size || orig.has(s.dir ?? ''))?.frameworkId;
  const to = (started?.data.to as string | undefined) ?? pack?.split('-to-')[1];
  const u = plan?.units.find((x) => x.id === unit);
  return {
    phase,
    mode: plan?.mode,
    kind: u?.kind,
    areas: u?.areas,
    features: [...new Set((disc.stacks ?? []).flatMap((s) => s.features ?? []))],
    stacks: {
      leaving: from ? playbookFor(from) : undefined,
      arriving: to ? playbookFor(to) : undefined,
    },
    pack,
  };
}

/** The bundle for a step, with the files it came from (for the digest). */
export function rulesForStep(
  ctx: Context,
  phase: string,
  unit?: string,
): { bundle: Bundle; facts: StepFacts } {
  const facts = stepFacts(ctx, phase, unit);
  const files = migrationRuleFiles(ctx.root, facts.pack);
  return {
    bundle: bundleFor(
      files.flatMap((f) => f.rules),
      facts,
    ),
    facts,
  };
}

export const NO_PACK = 'No pack for this pair: the stack playbooks are your rules.';

/** The `rulesFor` hook of `rwa next`. */
export const rulesHook: RulesFor = ({ phase, unit, ctx }): StepRules => {
  if (phase === 'done') return { rules: [], more: [] };
  const { bundle } = rulesForStep(ctx, phase, unit);
  const pin = pinnedRules(ctx);
  const changed = pin?.digest && pin.digest !== currentPin(ctx).digest;
  const notes = [
    bundle.noPack && ctx.plan ? NO_PACK : '',
    changed
      ? 'The rule files changed since this migration pinned them. Keep working with these rules; a person runs rwa rules upgrade to move the pin.'
      : '',
  ].filter(Boolean);
  return {
    rules: bundle.rules.map((r) => ({ id: r.id, level: r.level, title: r.title, text: r.text })),
    more: bundle.more,
    note: notes.length ? notes.join(' ') : undefined,
  };
};

/** The rule set a migration pins (design 2.5): harness table version, pack, digest of the composed files. */
export function currentPin(ctx: Context): { harness: string; pack?: string; digest: string } {
  const facts = stepFacts(ctx, 'plan');
  // local rules are the migration's own: writing one must not ask a person to move the pin
  const local = path.join(harnessDir(ctx.root), 'rules');
  const files = migrationRuleFiles(ctx.root, facts.pack).filter(
    (f) => !path.resolve(ctx.root, f.file).startsWith(local + path.sep),
  );
  return {
    harness: String(ctx.table.version ?? 1),
    ...(facts.pack ? { pack: facts.pack } : {}),
    digest: digestOf(files),
  };
}

/** The pinned rule set, if any (`rules-pinned` at plan approval, `rules-upgraded` after). */
export function pinnedRules(ctx: Context): { harness?: string; pack?: string; digest?: string } | undefined {
  const e = lastOf(ctx.events, (x) => x.type === 'rules-pinned' || x.type === 'rules-upgraded');
  return e?.data.rules as { harness?: string; pack?: string; digest?: string } | undefined;
}

/**
 * `rwa rules add`: a local rule (layer L5) learned in this migration, with the run that showed it as evidence. It goes
 * to `.rewrite-anything/rules/<area>.md` and is loaded for every later step; `rwa rules export` turns them into the
 * first draft of a pack.
 */
export function addLocalRule(
  root: string,
  o: { id: string; title: string; text: string; run: string; level?: 'must' | 'should'; when?: string },
): { file: string; id: string } {
  if (!/^[a-z0-9][a-z0-9-]*\.\d{2}$/.test(o.id))
    throw new HarnessError('bad-id', `"${o.id}" is not a rule id: <area>.<nn>, e.g. query.01`);
  if (!fs.existsSync(path.join(proofsDir(root), `${o.run}.json`)))
    throw new HarnessError(
      'no-run',
      `run ${o.run} is not in .rewrite-anything/proofs/; a local rule needs the number of the run that showed it (rwa status lists them, e.g. --run 0002)`,
    );
  if (o.title.trim().length < 8 || o.text.trim().length < 20)
    throw new HarnessError(
      'too-short',
      'give a title (an imperative) and a text that says what to do and why',
    );
  const existing = migrationRuleFiles(root).flatMap((f) => f.rules);
  if (existing.some((r) => r.id === `local/${o.id}`))
    throw new HarnessError('duplicate-id', `local/${o.id} exists; pick the next number`);
  const dir = path.join(harnessDir(root), 'rules');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${o.id.split('.')[0]}.md`);
  const block = [
    `## ${o.id} ${o.title.trim()}`,
    `- when: ${o.when ?? 'phase=port|fix'}`,
    `- level: ${o.level ?? 'should'}`,
    `- check: ${o.level === 'must' ? '`rwa prove <unit>`' : 'review'}`,
    `- evidence: .rewrite-anything/proofs/${o.run}.json`,
    '',
    o.text.trim(),
    '',
  ].join('\n');
  const head = fs.existsSync(file) ? `${fs.readFileSync(file, 'utf8').trimEnd()}\n\n` : '';
  fs.writeFileSync(file, `${head}${block}`);
  return { file, id: `local/${o.id}` };
}

/** `rwa rules export`: every local rule as one Markdown file, the draft of a pack's mappings (design 5.2). */
export function exportLocalRules(root: string): string {
  const files = loadRuleFiles([path.join(harnessDir(root), 'rules')], root);
  const parts = files.map((f) => f.text.trim());
  return [
    '---',
    'when: phase=port|fix',
    'level: should',
    'check: review',
    'evidence: the proof runs named on each rule',
    '---',
    '# Rules learned in this migration',
    '',
    'Drafts for a pack: move each rule to the pack file of its area, give it the pack namespace and real evidence.',
    '',
    ...parts,
    '',
  ].join('\n');
}

/** `rwa rules upgrade`: moves the pin to the rule files as they are now. Passed units keep their state. */
export function upgradeRules(root: string, by?: string): { from?: string; to: string } {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  const pin = currentPin(ctx);
  const from = pinnedRules(ctx)?.digest;
  if (from === pin.digest) return { from, to: pin.digest };
  appendEvent(root, 'rules-upgraded', { rules: pin, from }, { by });
  return { from, to: pin.digest };
}
