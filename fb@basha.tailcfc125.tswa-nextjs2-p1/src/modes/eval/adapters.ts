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

const SHARED_TMP = '/tmp';
const tmpEntries = (): Set<string> => {
  try {
    return new Set(fs.readdirSync(SHARED_TMP));
  } catch {
    return new Set();
  }
};

/**
 * Agents write scratch files to the literal path /tmp, whatever TMPDIR says. An entry that appeared there during the run
 * and that the run's own transcript names is the run's: record it and remove it, so a later run (of either arm) cannot
 * read it. Nothing else in /tmp is touched.
 */
export function sweepSharedTmp(before: Set<string>, transcript: string, dir = SHARED_TMP): string[] {
  const named = new Set([...transcript.matchAll(/(?:\/private)?\/tmp\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]));
  const made: string[] = [];
  let now: string[] = [];
  try {
    now = fs.readdirSync(dir);
  } catch {}
  for (const e of now)
    if (!before.has(e) && named.has(e)) {
      made.push(path.join(dir, e));
      fs.rmSync(path.join(dir, e), { recursive: true, force: true });
    }
  return made.sort();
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
  opts: { stream?: boolean; maxTurns?: number } = {},
): string[] {
  const args = [
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}',
    '--no-session-persistence',
    '--output-format',
    ...(opts.stream ? ['stream-json', '--verbose'] : ['json']),
  ];
  if (opts.maxTurns) args.push('--max-turns', String(opts.maxTurns));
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

/** The `result` event of a stream-json run; without one (killed, crashed) the tail of the output as an error. */
export function lastResult(stdout: string, stderr: string): Record<string, unknown> {
  for (const l of stdout.trimEnd().split('\n').reverse()) {
    if (!l.includes('"type":"result"')) continue;
    const j = parseJson(l, '');
    if (j.type === 'result') return j;
  }
  return { is_error: true, result: `${stdout}${stderr}`.slice(-2000) };
}

export const claudeCode: AgentAdapter = {
  id: 'claude-code',
  aliases: ['claude'],
  status: 'live',
  version: () => version('claude'),
  async run(p, { model, logFile }) {
    const started = Date.now();
    const deadline = started + (p.budgetMinutes ?? 25) * 60_000;
    const sessions = p.sessions ?? [{ prompt: p.prompt }];
    const meta: RunMeta = { agent: 'claude-code', version: version('claude'), model, turns: 0, cost_usd: 0 };
    const tmpBefore = tmpEntries();
    let transcript = '';
    for (const [i, s] of sessions.entries()) {
      const r = spawnSync(
        'claude',
        ['-p', s.prompt, ...claudeArgs(p, model, { stream: true, maxTurns: s.maxTurns })],
        {
          cwd: p.cwd,
          encoding: 'utf8',
          env: agentEnv(p.env),
          timeout: Math.max(1000, deadline - Date.now()),
          maxBuffer: 256 * 1024 * 1024,
        },
      );
      const out = lastResult(r.stdout ?? '', r.stderr ?? '');
      transcript += r.stdout ?? '';
      if (logFile) {
        // the final result (small, as before) and the whole transcript next to it
        const base = logFile.replace(/\.json$/, sessions.length > 1 ? `.session-${i + 1}` : '');
        fs.mkdirSync(path.dirname(logFile), { recursive: true });
        fs.writeFileSync(`${base}.json`, `${JSON.stringify(out, null, 2)}\n`);
        fs.writeFileSync(`${base}.transcript.jsonl`, r.stdout ?? '');
      }
      const usage = (out.modelUsage ?? {}) as Record<string, unknown>;
      meta.model = Object.keys(usage)[0] ?? meta.model;
      meta.turns = (meta.turns ?? 0) + ((out.num_turns as number | undefined) ?? 0);
      meta.cost_usd = (meta.cost_usd ?? 0) + ((out.total_cost_usd as number | undefined) ?? 0);
      meta.timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
      if (meta.timedOut) break;
      if (out.is_error && !(s.maxTurns && out.subtype === 'error_max_turns')) {
        meta.error = String(out.result ?? out.subtype ?? 'agent error').slice(0, 300);
        break;
      }
    }
    meta.seconds = Math.round((Date.now() - started) / 1000);
    meta.tmp_outside = sweepSharedTmp(tmpBefore, transcript);
    return meta;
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
