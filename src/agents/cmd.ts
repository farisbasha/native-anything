import fs from 'node:fs';
import path from 'node:path';

import { c, info } from '../core/util/log.js';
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
}): number {
  const res = initAgents({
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
    info(`${c.green('ok')} plugin, marketplace and llms-full.txt are up to date`);
    return 0;
  }
  for (const f of r.written) info(`${c.green('wrote')} ${f}`);
  for (const f of r.removed) info(`${c.yellow('removed')} ${f}`);
  if (!r.written.length && !r.removed.length) info('already up to date');
  return 0;
}
