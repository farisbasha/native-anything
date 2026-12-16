import fs from 'node:fs';
import path from 'node:path';

import { c, info } from '../core/util/log.js';
import { initAuto } from './auto.js';
import { type Action, packageRoot } from './files.js';
import { initAgents, parseAgents } from './init.js';
import { syncAgents } from './sync.js';

const icon: Record<Action['kind'], string> = {
  created: c.green('created  '),
  updated: c.cyan('updated  '),
  unchanged: c.dim('unchanged'),
  skipped: c.yellow('skipped  '),
};

/** Pack folders hold dozens of files: show one line per folder. */
function collapse(actions: Action[]): Action[] {
  const out: Action[] = [];
  const groups = new Map<string, Action[]>();
  for (const a of actions) {
    const m = /^(\.claude\/skills\/(?!rwa-loop\/)[^/]+|\.rewrite-anything\/packs\/[^/]+)\//.exec(a.file);
    if (!m) out.push(a);
    else groups.set(m[1], [...(groups.get(m[1]) ?? []), a]);
  }
  for (const [dir, list] of groups) {
    const kinds = [...new Set(list.map((x) => x.kind))];
    const kind =
      kinds.length === 1 ? kinds[0] : list.some((x) => x.kind === 'skipped') ? 'skipped' : 'updated';
    out.push({ file: `${dir}/`, kind, note: `${list.length} files` });
  }
  return out;
}

export function initCommand(o: {
  dir?: string;
  agent?: string;
  pack?: string;
  cli?: string;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  guard?: boolean;
  original?: string;
}): number {
  const res = initAgents({
    guard: o.guard,
    original: o.original
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    dir: o.dir ?? process.cwd(),
    agents: parseAgents(o.agent),
    packs: o.pack
      ? o.pack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    cli: o.cli,
    dryRun: o.dryRun,
    force: o.force,
  });
  if (o.json) console.log(JSON.stringify(res, null, 2));
  else {
    for (const a of collapse(res.actions))
      console.log(`${icon[a.kind]} ${a.file}${a.note ? c.dim(`  (${a.note})`) : ''}`);
    for (const h of res.hints) console.log(`\n${h}`);
  }
  info(
    c.dim(
      o.dryRun
        ? 'dry run: nothing written'
        : 'done. Restart your agent so it picks up the MCP server and skills.',
    ),
  );
  return 0;
}

/** `rwa init --auto [stack-dir] [--to <target>]`: detect, then write the starter config and the agent files. */
export function initAutoCommand(o: {
  dir?: string;
  stack?: string;
  to?: string;
  agent?: string;
  cli?: string;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  fromDiscovery?: string;
}): number {
  const r = initAuto({
    fromDiscovery: o.fromDiscovery,
    root: o.dir ?? process.cwd(),
    stack: o.stack,
    to: o.to,
    agent: o.agent,
    cli: o.cli,
    dryRun: o.dryRun,
    force: o.force,
  });
  if (o.json) {
    const { report: _r, ...rest } = r;
    console.log(JSON.stringify(rest, null, 2));
    return r.stack ? 0 : 1;
  }
  console.log(c.bold('Guessed'));
  for (const g of r.guesses)
    console.log(
      `  ${g.what.padEnd(14)} ${g.value}${c.dim(`  (${g.confidence !== undefined ? `${Math.round(g.confidence * 100)}% sure, ` : ''}${g.from})`)}`,
    );
  console.log(`\n${c.bold('Files')}`);
  for (const a of collapse(r.actions))
    console.log(`  ${icon[a.kind]} ${a.file}${a.note ? c.dim(`  (${a.note})`) : ''}`);
  if (r.hints.length) console.log(`\n${c.bold('To do')}`);
  for (const h of r.hints) console.log(`  ${h}`);
  info(c.dim(o.dryRun ? 'dry run: nothing written' : 'Check every guess; nothing was run.'));
  return r.stack ? 0 : 1;
}

export function agentsCommand(rest: string[], o: { check?: boolean }): number {
  if (rest[0] !== 'sync') throw new Error('usage: rwa agents sync [--check]');
  const root = packageRoot();
  if (!fs.existsSync(path.join(root, 'packs')) || !fs.existsSync(path.join(root, '.git')))
    throw new Error(
      '`rwa agents sync` regenerates files of the rewrite-anything repository: run it from a checkout',
    );
  const r = syncAgents(root, !!o.check);
  if (o.check) {
    if (r.stale.length) {
      console.error(
        `stale generated files (run \`rwa agents sync\`):\n${r.stale.map((s) => `  - ${s}`).join('\n')}`,
      );
      return 1;
    }
    info(
      `${c.green('ok')} plugin, marketplace, llms-full.txt and the contributor files (AGENTS.md, CLAUDE.md, Cursor, Copilot, marked blocks) are up to date`,
    );
    return 0;
  }
  for (const f of r.written) info(`${c.green('wrote')} ${f}`);
  for (const f of r.removed) info(`${c.yellow('removed')} ${f}`);
  if (!r.written.length && !r.removed.length) info('already up to date');
  return 0;
}
