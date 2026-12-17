import fs from 'node:fs';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { hasMigration } from '../core/harness/layout.js';
import { nextStep } from '../core/harness/next.js';
import {
  addLocalRule,
  exportLocalRules,
  migrationRuleFiles,
  packageRoot,
  rulesForStep,
  stepFacts,
  upgradeRules,
} from '../core/harness/rule-sources.js';
import { lintRules, loadRuleFiles } from '../core/harness/rules.js';
import { loadContext } from '../core/harness/state.js';
import { harnessAction, rootOf, who } from './harness-util.js';

const USAGE = `usage:
  rwa rules --for-step [--unit <id>] [--json]   the rules for the step rwa next names
  rwa rules show <id>                           one rule in full (K4, api.prove.03, express/run.01, express-to-fastify/query.04)
  rwa rules show api|app|web                    the mode page: every phase of that mode on one page
  rwa rules lint [paths...] [--json]            check rule files (default: harness stacks packs)
  rwa rules add --id <area.nn> --title "..." --text "..." --run <run> [--level must|should]
  rwa rules export [--out <file>]               local rules as the draft of a pack
  rwa rules upgrade                             move the migration's rule pin to the files as they are now`;

/** Top-level commands, for the undeclared-command lint (imported lazily: the table imports this file). */
async function commandNames(): Promise<Set<string>> {
  const { COMMANDS } = await import('./index.js');
  return new Set([...Object.keys(COMMANDS), 'web', 'mcp']);
}

/**
 * `rwa rules`: the rules engine (docs/rules/STYLE.md, docs/loop.md). Reads the kernel, the mode pages, the
 * stack playbooks, the pack and the project's local rules; selects the ones for a step by their `when`.
 */
export async function cmdRules(values: Values, rest: string[]): Promise<number> {
  const sub = values['for-step'] ? 'for-step' : rest[0];
  if (sub === 'lint') {
    const cwd = process.cwd();
    const pkg = packageRoot();
    const want = rest.slice(1).length ? rest.slice(1) : ['harness', 'stacks', 'packs'];
    const base = want.every((p) => fs.existsSync(path.resolve(cwd, p))) ? cwd : pkg;
    const files = loadRuleFiles(want, base);
    const issues = lintRules(files, { commands: await commandNames() });
    const errors = issues.filter((i) => i.severity === 'error');
    if (values.json) console.log(JSON.stringify({ files: files.length, issues }, null, 2));
    else {
      for (const i of issues)
        console.log(
          `${i.severity === 'error' ? 'error' : 'warn '} ${i.code.padEnd(18)} ${i.file}:${i.line}${i.rule ? ` ${i.rule}` : ''}  ${i.message}`,
        );
      console.log(
        `${files.length} file(s), ${files.reduce((n, f) => n + f.rules.length, 0)} rule(s): ${errors.length} error(s), ${issues.length - errors.length} warning(s)`,
      );
    }
    return errors.length ? 1 : 0;
  }
  const root = rootOf(values);
  if (sub === 'show') {
    const id = rest[1];
    if (!id) throw new Error(USAGE);
    // a mode page (harness/modes/<mode>.md): every phase of that mode on one page, as `rwa next` points to it
    const page = path.join(packageRoot(), 'harness', 'modes', `${id}.md`);
    if (/^[a-z]+$/.test(id) && fs.existsSync(page)) {
      process.stdout.write(fs.readFileSync(page, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, ''));
      return 0;
    }
    // the migration's own files first (local rules, the pinned pack), then everything the package has
    const mine = hasMigration(root)
      ? migrationRuleFiles(root, stepFacts(loadContext(root), 'plan').pack)
      : [];
    const all = [...mine, ...loadRuleFiles(['harness', 'stacks', 'packs', 'dist/packs'], packageRoot())];
    const r = all.flatMap((f) => f.rules).find((x) => x.id === id || x.short === id);
    if (!r) {
      console.error(`no rule ${id}`);
      return 1;
    }
    if (values.json) console.log(JSON.stringify(r, null, 2));
    else
      console.log(
        `${r.id}  ${r.title}\n  level: ${r.level ?? '-'}   check: ${r.check ?? '-'}   when: ${Object.entries(
          r.when,
        )
          .map(([k, v]) => `${k}=${v.join('|')}`)
          .join(
            ', ',
          )}\n  file: ${r.file}:${r.line}${r.evidence ? `\n  evidence: ${r.evidence}` : ''}\n\n${r.text}`,
      );
    return 0;
  }
  if (sub === 'for-step') {
    if (!hasMigration(root)) {
      console.error('no migration here. Start one with: rwa start');
      return 1;
    }
    const ctx = loadContext(root);
    const n = nextStep(ctx, { unit: values.unit });
    const { bundle, facts } = rulesForStep(ctx, n.phase, n.unit?.id ?? undefined);
    if (values.json) console.log(JSON.stringify({ facts, ...bundle }, null, 2));
    else {
      console.log(`rules for phase ${n.phase}${n.unit ? `, unit ${n.unit.id}` : ''} (${bundle.words} words)`);
      for (const r of bundle.rules) console.log(`\n${r.id}  [${r.level}] ${r.title}\n${r.text}`);
      if (bundle.more.length) console.log(`\nmore (rwa rules show <id>):\n  ${bundle.more.join('\n  ')}`);
    }
    return 0;
  }
  if (sub === 'add')
    return harnessAction(() => {
      if (!values.id || !values.title || !values.text || !values.run) throw new Error(USAGE);
      const level = values.level === 'must' ? 'must' : 'should';
      const r = addLocalRule(root, {
        id: values.id,
        title: values.title,
        text: values.text,
        run: values.run,
        level,
      });
      console.log(
        `${r.id} written to ${path.relative(process.cwd(), r.file) || r.file}. It is in every later bundle.`,
      );
      return 0;
    });
  if (sub === 'export') {
    const text = exportLocalRules(root);
    if (values.out) {
      fs.writeFileSync(values.out, text);
      console.log(`wrote ${values.out}`);
    } else process.stdout.write(text);
    return 0;
  }
  if (sub === 'upgrade')
    return harnessAction(() => {
      const r = upgradeRules(root, who(values));
      console.log(
        r.from === r.to ? 'The pin is current.' : `Rules pinned to ${r.to} (was ${r.from ?? 'none'}).`,
      );
      return 0;
    });
  throw new Error(USAGE);
}
