import fs from 'node:fs';
import path from 'node:path';

import { readDiscoveryDirs } from '../core/harness/discovery.js';
import { harnessFile } from '../core/harness/layout.js';
import { packDir } from '../mcp/packs.js';
import {
  type Action,
  MANAGED,
  mergeMcp,
  packFileSkip,
  readTemplate,
  upsertBlock,
  type Writer,
  walk,
  writeManaged,
} from './files.js';
import { guardRules } from './kernel.js';

export const AGENTS = ['claude', 'cursor', 'codex', 'copilot'] as const;
export type Agent = (typeof AGENTS)[number];

export interface InitOptions {
  dir: string;
  agents: Agent[];
  /** Pack ids whose files are copied into the project (verified packs from the npm package, any pack from a checkout). */
  packs?: string[];
  /** Path to dist/src/cli.js: the MCP entry then runs `node <cli> mcp` instead of `npx -y rewrite-anything mcp`. */
  cli?: string;
  dryRun?: boolean;
  force?: boolean;
  /** Claude Code: deny edits to the original and to the judge lock and journal (`.claude/settings.json`). */
  guard?: boolean;
  /** The original's folders for the guard; default plan.json or discovery.json of a started migration. */
  original?: string[];
}

export interface InitResult {
  actions: Action[];
  hints: string[];
}

const marker = (kind: 'md' | 'json') => (kind === 'md' ? `<!-- ${MANAGED} -->` : '');

/** `description` front matter of a SKILL.md or .mdc body, used to build Cursor rules. */
function skillBody(text: string): { name: string; description: string; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error('template without front matter');
  const get = (k: string) => new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(m[1])?.[1].trim() ?? '';
  return { name: get('name'), description: get('description'), body: m[2].trim() };
}

function mcpEntry(o: InitOptions, vscode: boolean): Record<string, unknown> {
  const base = o.cli
    ? { command: 'node', args: [path.resolve(o.cli), 'mcp'] }
    : { command: 'npx', args: ['-y', 'rewrite-anything', 'mcp'] };
  return vscode ? { type: 'stdio', ...base } : base;
}

function copyPack(w: Writer, id: string, dest: string): void {
  const src = packDir(id);
  if (!src)
    throw new Error(
      `pack "${id}" is not available in this install (experimental packs are not in the npm package): use a checkout of the repo, or read it with the pack_show tool`,
    );
  const files = walk(src, packFileSkip);
  for (const f of files) {
    const target = path.join(dest, f);
    const content = fs.readFileSync(path.join(src, f));
    if (!fs.existsSync(target)) {
      if (!w.dryRun) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content);
      }
      w.actions.push({ file: path.relative(w.dir, target), kind: 'created' });
    } else if (fs.readFileSync(target).equals(content)) {
      w.actions.push({ file: path.relative(w.dir, target), kind: 'unchanged' });
    } else if (fs.existsSync(path.join(dest, '.rwa-managed')) || w.force) {
      if (!w.dryRun) fs.writeFileSync(target, content);
      w.actions.push({ file: path.relative(w.dir, target), kind: 'updated' });
    } else {
      w.actions.push({ file: path.relative(w.dir, target), kind: 'skipped', note: 'exists (use --force)' });
    }
  }
  if (!w.dryRun)
    fs.writeFileSync(path.join(dest, '.rwa-managed'), 'files here are refreshed by `rwa init`\n');
}

/** `rwa init --agent claude|cursor|codex|copilot|all`: writes the agent files into a user's project. */
export function initAgents(o: InitOptions): InitResult {
  const dir = path.resolve(o.dir);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`not a folder: ${dir}`);
  const w: Writer = { dir, dryRun: !!o.dryRun, force: !!o.force, actions: [] };
  const hints: string[] = [];
  const packs = o.packs ?? [];
  // one source: harness/kernel.md (templates/agents/ is generated from it by `rwa agents sync`); packs reach the
  // agent as rules through `rwa next`
  const block = readTemplate('core.md').trim();
  const loop = readTemplate('skills/rwa-loop/SKILL.md');
  const loopParts = skillBody(loop);

  for (const a of o.agents) {
    if (a === 'claude') {
      upsertBlock(w, path.join(dir, 'CLAUDE.md'), block);
      mergeMcp(w, path.join(dir, '.mcp.json'), 'mcpServers', mcpEntry(o, false));
      writeManaged(
        w,
        path.join(dir, '.claude/skills/rwa-loop/SKILL.md'),
        loop.replace(/^(---\n[\s\S]*?\n---\n)/, `$1${marker('md')}\n`),
      );
      for (const id of packs) {
        const src = packDir(id);
        if (!src) throw new Error(`pack "${id}" is not available in this install`);
        const name =
          /^name:\s*(.+)$/m.exec(fs.readFileSync(path.join(src, 'SKILL.md'), 'utf8'))?.[1].trim() ??
          `rewrite-anything-${id}`;
        copyPack(w, id, path.join(dir, '.claude/skills', name));
      }
      if (o.guard) {
        const dirs = o.original?.length ? o.original : readOriginalDirs(dir);
        if (!dirs.length)
          hints.push(
            'Guard: no original folder known yet (pass --original <dir>, or run rwa init --guard again after the plan); only judge.lock and the journal are protected.',
          );
        mergeDeny(w, path.join(dir, '.claude/settings.json'), guardRules(dirs));
      }
    }
    if (a === 'cursor') {
      const fm = (description: string, extra = '') =>
        `---\ndescription: ${description}\n${extra}alwaysApply: false\n---\n${marker('md')}\n`;
      writeManaged(
        w,
        path.join(dir, '.cursor/rules/rewrite-anything.mdc'),
        `${fm('Rules for rewriting, porting or migrating an app or backend and proving the port matches the original with rewrite-anything (rwa).')}${block}\n`,
      );
      writeManaged(
        w,
        path.join(dir, '.cursor/rules/rwa-loop.mdc'),
        `${fm(loopParts.description)}${loopParts.body}\n`,
      );
      mergeMcp(w, path.join(dir, '.cursor/mcp.json'), 'mcpServers', mcpEntry(o, false));
    }
    if (a === 'codex') {
      upsertBlock(w, path.join(dir, 'AGENTS.md'), block);
      hints.push(
        `Codex: register the MCP server once: codex mcp add rewrite-anything -- ${o.cli ? `node ${path.resolve(o.cli)} mcp` : 'npx -y rewrite-anything mcp'}`,
      );
    }
    if (a === 'copilot') {
      upsertBlock(w, path.join(dir, '.github/copilot-instructions.md'), block);
      mergeMcp(w, path.join(dir, '.vscode/mcp.json'), 'servers', mcpEntry(o, true));
    }
  }
  if (packs.length && o.agents.some((a) => a !== 'claude'))
    for (const id of packs) copyPack(w, id, path.join(dir, '.rewrite-anything/packs', id));
  return { actions: w.actions, hints };
}

export function parseAgents(v: string | undefined): Agent[] {
  const list = (v ?? 'all')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (list.includes('all')) return [...AGENTS];
  const bad = list.filter((x) => !(AGENTS as readonly string[]).includes(x));
  if (bad.length) throw new Error(`unknown agent "${bad.join(', ')}": use ${AGENTS.join(', ')} or all`);
  return list as Agent[];
}

function readOriginalDirs(dir: string): string[] {
  try {
    const plan = JSON.parse(fs.readFileSync(harnessFile(dir, 'plan'), 'utf8')) as {
      original?: { dirs?: string[] };
    };
    if (plan.original?.dirs?.length) return plan.original.dirs;
  } catch {
    /* no plan yet */
  }
  return readDiscoveryDirs(dir);
}

/** Adds deny rules to a Claude Code settings file, keeping everything else in it. */
function mergeDeny(w: Writer, file: string, rules: string[]): void {
  const rel = path.relative(w.dir, file);
  let cfg: { permissions?: { deny?: string[] } } & Record<string, unknown> = {};
  if (fs.existsSync(file)) {
    try {
      cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      w.actions.push({ file: rel, kind: 'skipped', note: 'not plain JSON; add the deny rules by hand' });
      return;
    }
  }
  const deny = new Set(cfg.permissions?.deny ?? []);
  const before = deny.size;
  for (const r of rules) deny.add(r);
  if (deny.size === before && fs.existsSync(file)) {
    w.actions.push({ file: rel, kind: 'unchanged' });
    return;
  }
  const existed = fs.existsSync(file);
  const next = { ...cfg, permissions: { ...(cfg.permissions ?? {}), deny: [...deny] } };
  if (!w.dryRun) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  }
  w.actions.push({ file: rel, kind: existed ? 'updated' : 'created' });
}
