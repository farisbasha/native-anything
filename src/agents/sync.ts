import fs from 'node:fs';
import path from 'node:path';

import { listPackDirs } from '../core/packs/manifest.js';
import { contribOutputs } from './contrib.js';
import { docsBlockOutputs } from './docs-blocks.js';
import { packFileSkip, walk } from './files.js';
import { kernelText, loopSkill } from './kernel.js';

// Generated agent files that live in the repository: the Claude Code plugin + marketplace and llms-full.txt.
// `rwa agents sync` writes them; `rwa agents sync --check` (CI) fails when they are stale.

const PLUGIN = 'plugins/rewrite-anything';
const REPO = 'https://github.com/farisbasha/rewrite-anything';

type Out = Map<string, string | Buffer>;

const jsonText = (o: unknown): string => `${JSON.stringify(o, null, 2)}\n`;

export function buildOutputs(root: string): Out {
  const out: Out = new Map();
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };

  out.set(
    '.claude-plugin/marketplace.json',
    jsonText({
      $schema: 'https://anthropic.com/claude-code/marketplace.schema.json',
      name: 'rewrite-anything',
      description: 'Rewrite any application. Prove nothing changed. A migration harness for coding agents.',
      owner: { name: 'Faris Basha' },
      plugins: [
        {
          name: 'rewrite-anything',
          source: `./${PLUGIN}`,
          description:
            'A migration harness for your agent: the rwa-loop skill (follow rwa next, prove each unit), one skill per migration pack, and the MCP server.',
          version: pkg.version,
          category: 'development',
          keywords: ['migration', 'port', 'proof', 'rewrite', 'mcp'],
        },
      ],
    }),
  );
  out.set(
    `${PLUGIN}/.claude-plugin/plugin.json`,
    jsonText({
      name: 'rewrite-anything',
      description:
        'Rewrite any application, prove nothing changed: the rwa-loop skill (rules per phase, rwa next, the judge), one skill per pack, MCP server.',
      version: pkg.version,
      author: { name: 'Faris Basha' },
      homepage: REPO,
      repository: REPO,
      license: 'MIT',
      keywords: ['migration', 'port', 'proof', 'rewrite', 'mcp'],
    }),
  );
  out.set(
    `${PLUGIN}/.mcp.json`,
    jsonText({
      mcpServers: { 'rewrite-anything': { command: 'npx', args: ['-y', 'rewrite-anything', 'mcp'] } },
    }),
  );
  // the user's agent files: generated from harness/kernel.md (src/agents/kernel.ts)
  out.set('templates/agents/core.md', kernelText(root));
  out.set('templates/agents/skills/rwa-loop/SKILL.md', loopSkill(root));
  out.set(`${PLUGIN}/skills/rwa-loop/SKILL.md`, loopSkill(root));

  const packBlocks: string[] = [];
  for (const dir of listPackDirs(root)) {
    const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    const name = /^name:\s*(.+)$/m.exec(skill)?.[1].trim();
    if (!name) throw new Error(`${dir}/SKILL.md has no name in its front matter`);
    for (const f of walk(dir, packFileSkip))
      out.set(`${PLUGIN}/skills/${name}/${f}`, fs.readFileSync(path.join(dir, f)));
    packBlocks.push(`## Pack skill: ${name}\n\n${skill.replace(/^---\n[\s\S]*?\n---\n/, '').trim()}`);
  }

  // the loop description from docs/how-it-works.md, copied into README.md, docs/agents.md and llms.txt first, so that
  // llms-full.txt below is built from the updated copies in the same run (src/agents/docs-blocks.ts)
  const blocks = docsBlockOutputs(root);
  for (const [rel, content] of blocks) out.set(rel, content);
  const current = (rel: string): string | undefined =>
    blocks.get(rel) ??
    (fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), 'utf8') : undefined);
  const intro = (current('llms.txt') ?? '').replace(/<!--[\s\S]*?-->\n*/g, '').trim();
  const agentsDoc = current('docs/agents.md');
  out.set(
    'llms-full.txt',
    `${intro}\n\n---\n\n# Agent instructions (the block \`rwa init\` writes into AGENTS.md / CLAUDE.md / Cursor rules / Copilot instructions)\n\n${kernelText(root).trim()}\n\n---\n\n# Skill: rwa-loop\n\n${loopSkill(
      root,
    )
      .replace(/^---\n[\s\S]*?\n---\n/, '')
      .trim()}\n\n---\n\n${packBlocks.join('\n\n---\n\n')}\n${agentsDoc ? `\n---\n\n${agentsDoc.replace(/<!--[\s\S]*?-->\n*/g, '').trim()}\n` : ''}`,
  );
  // the contributor harness: root AGENTS.md, CLAUDE.md, Cursor and Copilot files, marked blocks (src/agents/contrib.ts)
  for (const [rel, content] of contribOutputs(root)) out.set(rel, content);
  return out;
}

export interface SyncResult {
  written: string[];
  stale: string[];
  removed: string[];
}

export function syncAgents(root: string, check: boolean): SyncResult {
  const out = buildOutputs(root);
  const r: SyncResult = { written: [], stale: [], removed: [] };
  for (const [rel, content] of out) {
    const f = path.join(root, rel);
    const same = fs.existsSync(f) && fs.readFileSync(f).equals(Buffer.from(content));
    if (same) continue;
    r.stale.push(rel);
    if (!check) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, content);
      r.written.push(rel);
    }
  }
  const skills = path.join(root, PLUGIN, 'skills');
  for (const rel of walk(skills)) {
    const full = `${PLUGIN}/skills/${rel}`;
    if (out.has(full)) continue;
    r.stale.push(`${full} (no longer generated)`);
    if (!check) {
      fs.rmSync(path.join(skills, rel));
      r.removed.push(full);
    }
  }
  if (!check) pruneEmpty(skills);
  return r;
}

function pruneEmpty(dir: string): void {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }))
    if (e.isDirectory()) pruneEmpty(path.join(dir, e.name));
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}
