// Claude Code, non-interactive (`claude -p`), isolated from the machine it runs on:
//   --setting-sources project   no user settings, hooks or user CLAUDE.md; the copy's own CLAUDE.md / AGENTS.md load
//   --strict-mcp-config         no MCP servers from the user's configuration
//   GH_TOKEN / GITHUB_TOKEN     blanked, and the copy has no git remote, so nothing can be pushed or posted
//   npm install / ci denied     node_modules is a symlink to the maintainer's checkout
// The copy is a temporary folder; it never sees the maintainer's files. Needs a logged-in `claude` CLI.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { prompt } from '../lib.mjs';

export const CLAUDE_FLAGS = (model) => [
  '--model',
  model,
  '--setting-sources',
  'project',
  '--strict-mcp-config',
  '--mcp-config',
  '{"mcpServers":{}}',
  '--permission-mode',
  'bypassPermissions',
  '--disallowedTools',
  'Bash(npm install:*)',
  'Bash(npm i:*)',
  'Bash(npm ci:*)',
  'Bash(npm update:*)',
  'Bash(git push:*)',
  'Bash(gh:*)',
  'WebSearch',
  '--output-format',
  'json',
];

const env = () => ({ ...process.env, GH_TOKEN: '', GITHUB_TOKEN: '', GIT_TERMINAL_PROMPT: '0' });

export function claudeVersion() {
  const r = spawnSync('claude', ['--version'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : undefined;
}

/** Ask once in `dir` with the same flags; used by the canary check. */
export function ask(dir, text, model) {
  const r = spawnSync('claude', ['-p', text, ...CLAUDE_FLAGS(model)], {
    cwd: dir,
    encoding: 'utf8',
    env: env(),
    timeout: 10 * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { is_error: true, result: `${r.stdout}${r.stderr}`.slice(0, 2000) };
  }
}

export async function runClaude(task, dir, { model = 'sonnet', budgetMinutes = 25, logDir } = {}) {
  const started = Date.now();
  const r = spawnSync('claude', ['-p', prompt(task), ...CLAUDE_FLAGS(model)], {
    cwd: dir,
    encoding: 'utf8',
    env: env(),
    timeout: budgetMinutes * 60_000,
    maxBuffer: 256 * 1024 * 1024,
  });
  let out = {};
  try {
    out = JSON.parse(r.stdout);
  } catch {
    out = { is_error: true, result: `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-2000) };
  }
  if (logDir) {
    fs.mkdirSync(logDir, { recursive: true });
    fs.writeFileSync(path.join(logDir, `${task.id}.json`), `${JSON.stringify(out, null, 2)}\n`);
  }
  return {
    agent: 'claude-code',
    version: claudeVersion(),
    model: Object.keys(out.modelUsage ?? {})[0] ?? model,
    seconds: Math.round((Date.now() - started) / 1000),
    timedOut: r.error?.code === 'ETIMEDOUT',
    turns: out.num_turns,
    cost_usd: out.total_cost_usd,
    error: out.is_error ? String(out.result ?? '').slice(0, 300) : undefined,
  };
}
