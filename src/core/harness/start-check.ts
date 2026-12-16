import { spawn } from 'node:child_process';
import fs from 'node:fs';

import { originalFingerprint } from './fingerprint.js';
import { appendEvent } from './journal.js';
import { harnessFile, insideRoot, readJson } from './layout.js';
import { HarnessError } from './loop.js';
import { loadContext, originalDirs } from './state.js';

interface Stack {
  dir: string;
  kind?: string;
  run?: { command: string } | string;
  ports?: number[];
  readyPath?: string;
}

export interface StackCheck {
  dir: string;
  ok: boolean;
  detail: string;
}

async function waitHttp(url: string, ms: number, alive: () => boolean): Promise<string | undefined> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (!alive()) return undefined;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      return `HTTP ${r.status}`;
    } catch {
      await new Promise((res) => setTimeout(res, 300));
    }
  }
  return undefined;
}

/**
 * Gates G2 and G3: runs each original stack's confirmed run command from discovery.json, waits until it answers on
 * its first port and readyPath (servers) or keeps running without error (apps), stops it, then records the original
 * fingerprint. Never edits the original.
 */
export async function startCheck(
  root: string,
  opts: { timeoutMs?: number; by?: string } = {},
): Promise<StackCheck[]> {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  const f = harnessFile(root, 'discovery');
  if (!fs.existsSync(f))
    throw new HarnessError('no-discovery', 'write .rewrite-anything/discovery.json first');
  if (
    !ctx.events.some(
      (e) =>
        e.type === 'artifact-accepted' &&
        e.data.artifact === 'discovery' &&
        e.data.digest === ctx.digests.discovery,
    )
  )
    throw new HarnessError(
      'discovery-not-validated',
      'run rwa validate .rewrite-anything/discovery.json first (gate G1)',
    );
  const stacks = ((readJson(f) as { stacks?: Stack[] }).stacks ?? []).filter((s) => s.kind !== 'library');
  const results: StackCheck[] = [];
  for (const s of stacks) {
    const cmd = typeof s.run === 'string' ? s.run : s.run?.command;
    const cwd = insideRoot(root, s.dir);
    if (!cmd || !cwd) {
      results.push({ dir: s.dir, ok: false, detail: 'no run command in discovery.json' });
      continue;
    }
    const child = spawn(cmd, {
      cwd,
      shell: true,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let exited: number | null | undefined;
    let tail = '';
    const keep = (b: Buffer) => {
      tail = (tail + b.toString()).slice(-600);
    };
    child.stdout?.on('data', keep);
    child.stderr?.on('data', keep);
    child.on('exit', (code) => {
      exited = code;
    });
    const alive = () => exited === undefined;
    let ok = false;
    let detail = '';
    try {
      if (s.ports?.length) {
        const url = `http://127.0.0.1:${s.ports[0]}${s.readyPath ?? '/'}`;
        const got = await waitHttp(url, opts.timeoutMs ?? 60_000, alive);
        ok = !!got;
        detail = got
          ? `${url} answered ${got}`
          : alive()
            ? `${url} did not answer in time`
            : `exited with ${exited} before answering`;
      } else {
        await new Promise((res) => setTimeout(res, Math.min(opts.timeoutMs ?? 10_000, 10_000)));
        ok = alive() || exited === 0;
        detail = ok ? 'started without an error' : `exited with ${exited}`;
      }
    } finally {
      if (alive()) {
        try {
          if (child.pid) process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM');
        } catch {}
      }
    }
    if (!ok && tail.trim()) detail += `; last output: ${tail.trim().split('\n').slice(-3).join(' | ')}`;
    results.push({ dir: s.dir, ok, detail });
  }
  if (results.length && results.every((r) => r.ok)) {
    appendEvent(
      root,
      'gate-passed',
      { gate: 'G2', stacks: results.map((r) => `${r.dir}: ${r.detail}`) },
      { by: opts.by },
    );
    const dirs = originalDirs(root, ctx.plan);
    appendEvent(
      root,
      'gate-passed',
      { gate: 'G3', original: originalFingerprint(root, dirs), dirs },
      { by: opts.by },
    );
  }
  return results;
}
