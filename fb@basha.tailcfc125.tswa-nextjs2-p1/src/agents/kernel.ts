import fs from 'node:fs';
import path from 'node:path';

import { packageRoot } from './files.js';

/**
 * The agent files of a user's project come from one source, `harness/kernel.md` (HARNESS-DESIGN 2.6): the AGENTS.md,
 * CLAUDE.md, Cursor and Copilot block is the kernel, and the rwa-loop skill is the kernel with a description. Every
 * other rule reaches the agent through `rwa next`. `rwa agents sync` regenerates templates/agents/ from here.
 */

export const LOOP_DESCRIPTION =
  'Migrate, rewrite or port an app or backend with rewrite-anything: run rwa next, do the step it names, prove each unit with rwa prove. Use when asked to rewrite, migrate or port an app or backend, or to check that a port still behaves like the original.';

export function kernelText(root = packageRoot()): string {
  return `${fs.readFileSync(path.join(root, 'harness', 'kernel.md'), 'utf8').trim()}\n`;
}

export function loopSkill(root = packageRoot()): string {
  return `---\nname: rwa-loop\ndescription: ${LOOP_DESCRIPTION}\n---\n\n${kernelText(root)}`;
}

/**
 * Claude Code permission rules that deny edits to the original and to the judge lock and journal (design 4.1: an
 * instruction made harder to ignore, not an attested guarantee). Paths are relative to the project folder.
 */
export function guardRules(originalDirs: string[]): string[] {
  const paths = [
    ...originalDirs.map((d) => `./${d.replace(/^\.\/|\/+$/g, '')}/**`),
    './.rewrite-anything/judge.lock',
    './.rewrite-anything/journal.jsonl',
  ];
  return paths.flatMap((p) => [`Edit(${p})`, `Write(${p})`]);
}
