import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import type { AgentAdapter, Prepared, RunMeta } from './types.js';

/** Never handed to an agent: tokens that could push, post or spend on the maintainer's accounts. */
const SCRUB = ['GH_TOKEN', 'GITHUB_TOKEN', 'NPM_TOKEN', 'NODE_AUTH_TOKEN'];

function agentEnv(extra?: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', ...extra };
  for (const k of SCRUB) env[k] = '';
  return env;
}

const version = (cmd: string, args = ['--version']) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : undefined;
};

/**
 * Claude Code, non-interactive (`claude -p`), isolated from the machine it runs on:
 *   --setting-sources project   no user settings, hooks or user CLAUDE.md; the folder's own CLAUDE.md loads
 *   --strict-mcp-config         no MCP servers from the user's configuration
 *   tokens blanked              nothing can be pushed or posted; copies have no git remote
 *   npm install / gh denied     node_modules may be a symlink to the maintainer's checkout
 * Prove it on your machine with `rwa eval canary` before a real run.
 */
const DENY = [
  'Bash(npm install:*)',
  'Bash(npm i:*)',
  'Bash(npm ci:*)',
  'Bash(npm update:*)',
  'Bash(git push:*)',
  'Bash(gh:*)',
  'WebSearch',
];

export function claudeArgs(
  p: Pick<Prepared, 'allowedTools' | 'disallowedTools' | 'addDirs'>,
  model?: string,
): string[] {
  const args = [
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}',
    '--no-session-persistence',
    '--output-format',
    'json',
  ];
  if (model) args.push('--model', model);
  for (const d of p.addDirs ?? []) args.push('--add-dir', d);
  if (p.allowedTools?.length) args.push('--permission-mode', 'dontAsk', '--allowedTools', ...p.allowedTools);
  else args.push('--permission-mode', 'bypassPermissions');
  args.push('--disallowedTools', ...DENY, ...(p.disallowedTools ?? []));
  return args;
}

function parseJson(stdout: string, stderr: string): Record<string, unknown> {
  try {
    return JSON.parse(stdout);
  } catch {
    return { is_error: true, result: `${stdout ?? ''}${stderr ?? ''}`.slice(-2000) };
  }
}

export const claudeCode: AgentAdapter = {
  id: 'claude-code',
  aliases: ['claude'],
  status: 'live',
  version: () => version('claude'),
  async run(p, { model, logFile }) {
    const started = Date.now();
    const r = spawnSync('claude', ['-p', p.prompt, ...claudeArgs(p, model)], {
      cwd: p.cwd,
      encoding: 'utf8',
      env: agentEnv(p.env),
      timeout: (p.budgetMinutes ?? 25) * 60_000,
      maxBuffer: 256 * 1024 * 1024,
    });
    const out = parseJson(r.stdout, r.stderr);
    if (logFile) {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      fs.writeFileSync(logFile, `${JSON.stringify(out, null, 2)}\n`);
    }
    const usage = (out.modelUsage ?? {}) as Record<string, unknown>;
    return {
      agent: 'claude-code',
      version: version('claude'),
      model: Object.keys(usage)[0] ?? model,
      seconds: Math.round((Date.now() - started) / 1000),
      timedOut: (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT',
      turns: out.num_turns as number | undefined,
      cost_usd: out.total_cost_usd as number | undefined,
      error: out.is_error ? String(out.result ?? '').slice(0, 300) : undefined,
    } satisfies RunMeta;
  },
  ask(cwd, text, model) {
    const r = spawnSync('claude', ['-p', text, ...claudeArgs({ allowedTools: ['Read'] }, model)], {
      cwd,
      encoding: 'utf8',
      env: agentEnv(),
      timeout: 10 * 60_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    const out = parseJson(r.stdout, r.stderr);
    return { result: String(out.result ?? ''), is_error: !!out.is_error };
  },
};

/**
 * An adapter written to an agent's documented non-interactive CLI but never run here: no account with a usable model.
 * `rwa eval run` refuses it unless --unverified is given, and every row it makes says `adapter_verified: false`.
 */
function notRun(
  id: string,
  cmd: string,
  args: (p: Prepared, model?: string) => string[],
  note: string,
): AgentAdapter {
  return {
    id,
    status: 'not-run',
    note,
    version: () => version(cmd),
    async run(p, { model, logFile }) {
      const started = Date.now();
      const r = spawnSync(cmd, args(p, model), {
        cwd: p.cwd,
        encoding: 'utf8',
        env: agentEnv(p.env),
        timeout: (p.budgetMinutes ?? 25) * 60_000,
        maxBuffer: 256 * 1024 * 1024,
      });
      if (logFile) {
        fs.mkdirSync(path.dirname(logFile), { recursive: true });
        fs.writeFileSync(logFile, `${r.stdout ?? ''}\n${r.stderr ?? ''}`);
      }
      return {
        agent: id,
        version: version(cmd),
        model,
        seconds: Math.round((Date.now() - started) / 1000),
        timedOut: (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT',
        error: r.status === 0 ? undefined : `exit ${r.status}: ${(r.stderr ?? '').slice(-300)}`,
      };
    },
  };
}

/** OpenAI Codex CLI: `codex exec` in the folder, sandboxed to it. Not run: the test account has no usable model. */
export const codex = notRun(
  'codex',
  'codex',
  (p, model) => [
    'exec',
    '--skip-git-repo-check',
    '--sandbox',
    'workspace-write',
    '-C',
    p.cwd,
    ...(model ? ['-m', model] : []),
    p.prompt,
  ],
  'not run: no Codex account with a usable model; written to `codex exec` as documented',
);

/** Cursor's agent CLI in print mode. Not run: no Cursor account on the eval machine. */
export const cursor = notRun(
  'cursor',
  'cursor-agent',
  (p, model) => ['-p', '--output-format', 'json', ...(model ? ['--model', model] : []), p.prompt],
  'not run: no Cursor account on the eval machine; written to `cursor-agent -p` as documented',
);

export const ADAPTERS: AgentAdapter[] = [claudeCode, codex, cursor];

export function adapterFor(name: string): AgentAdapter | undefined {
  return ADAPTERS.find((a) => a.id === name || a.aliases?.includes(name));
}
