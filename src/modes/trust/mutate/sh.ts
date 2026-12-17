import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface ShResult {
  code: number;
  /** The last lines of output, for messages. */
  tail: string;
  seconds: number;
}

/**
 * Runs one shell command and appends its output to `log`. With `heavy` and RWA_HEAVY set (a wrapper that takes the command
 * as its one argument, like the shared `~/rwa-locks/heavy` on the proof box) the command waits for a free slot first, so
 * a long mutation run never holds a slot between steps.
 */
export function sh(
  cmd: string,
  o: {
    cwd?: string;
    env?: Record<string, string | undefined>;
    log?: string;
    timeoutMs?: number;
    heavy?: boolean;
  } = {},
): ShResult {
  const started = Date.now();
  const heavy = o.heavy && process.env.RWA_HEAVY ? process.env.RWA_HEAVY : undefined;
  const r = heavy
    ? spawnSync(heavy, [cmd], {
        cwd: o.cwd,
        env: { ...process.env, ...o.env },
        encoding: 'utf8',
        maxBuffer: 1 << 28,
        timeout: o.timeoutMs,
      })
    : spawnSync('bash', ['-c', cmd], {
        cwd: o.cwd,
        env: { ...process.env, ...o.env },
        encoding: 'utf8',
        maxBuffer: 1 << 28,
        timeout: o.timeoutMs,
      });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (o.log) {
    fs.mkdirSync(path.dirname(o.log), { recursive: true });
    fs.appendFileSync(o.log, `$ ${cmd}\n${text}\n[exit ${r.status ?? `signal ${r.signal}`}]\n`);
  }
  return {
    code: r.status ?? (r.error ? 1 : 124),
    tail: text.trim().split('\n').slice(-12).join('\n'),
    seconds: Math.round((Date.now() - started) / 1000),
  };
}

/** Single-quotes a value for bash. */
export const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

export interface Step {
  name: string;
  cmd: string;
  /** Exit codes that let the next step run (default [0]; 'any' = always). The proof exits 2 for "differences", a result, not a failure. */
  ok?: number[] | 'any';
}

/** Steps of one mutant: the first failing step ends the group, the script goes on with the next group. */
export interface Group {
  id: string;
  steps: Step[];
}

export interface StepsResult {
  /** The first step that failed, with its exit code and the end of its output. */
  failed?: { name: string; code: number; tail: string };
  codes: Record<string, number>;
}

const okCodes = (s: Step): number[] | 'any' => s.ok ?? [0];

/**
 * Runs groups of commands as ONE shell script under one slot of the shared heavy wrapper. Waiting for a slot once per
 * command made a long run queue behind every other lane dozens of times; a batch of a few mutants waits once.
 */
export function runGroups(
  groups: Group[],
  o: { dir: string; env?: Record<string, string | undefined>; log?: string },
): { results: Record<string, StepsResult>; seconds: number } {
  const started = Date.now();
  fs.mkdirSync(o.dir, { recursive: true });
  const base = path.join(o.dir, `batch-${groups[0]?.id ?? 'x'}`);
  fs.mkdirSync(base, { recursive: true });
  const script = path.join(base, 'steps.sh');
  const lines = ['#!/bin/bash', 'set +e'];
  for (const g of groups) {
    lines.push(`# ${g.id}`, '__fail=0');
    for (const s of g.steps) {
      const log = q(path.join(base, `${g.id}.${s.name}.log`));
      const ok = okCodes(s);
      lines.push(
        'if [ $__fail -eq 0 ]; then',
        `  ( ${s.cmd} ) > ${log} 2>&1`,
        '  c=$?',
        `  echo "${g.id} ${s.name} $c" >> ${q(path.join(base, 'codes.txt'))}`,
        ...(ok === 'any'
          ? []
          : [`  if ! { ${ok.map((n) => `[ $c -eq ${n} ]`).join(' || ')}; }; then __fail=1; fi`]),
        'fi',
      );
    }
  }
  fs.writeFileSync(script, `${lines.join('\n')}\n`);
  fs.rmSync(path.join(base, 'codes.txt'), { force: true });
  sh(`bash ${q(script)}`, { env: o.env, log: o.log, heavy: true });
  const codes = new Map<string, Record<string, number>>();
  const f = path.join(base, 'codes.txt');
  for (const l of fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : []) {
    const m = /^(\S+) (\S+) (\d+)$/.exec(l);
    if (m) codes.set(m[1], { ...(codes.get(m[1]) ?? {}), [m[2]]: Number(m[3]) });
  }
  const results: Record<string, StepsResult> = {};
  for (const g of groups) {
    const c = codes.get(g.id) ?? {};
    let failed: StepsResult['failed'];
    for (const s of g.steps) {
      const ok = okCodes(s);
      const code = c[s.name];
      if (code === undefined || (ok !== 'any' && !ok.includes(code))) {
        const lf = path.join(base, `${g.id}.${s.name}.log`);
        const tail = fs.existsSync(lf)
          ? fs.readFileSync(lf, 'utf8').trim().split('\n').slice(-6).join(' ')
          : 'did not run';
        failed = { name: s.name, code: code ?? 124, tail };
        break;
      }
    }
    results[g.id] = { failed, codes: c };
  }
  return { results, seconds: Math.round((Date.now() - started) / 1000) };
}
