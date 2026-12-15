import { type SpawnOptions, spawn } from 'node:child_process';

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
  ms: number;
}

export interface ExecOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  /** Kill after this many ms. */
  timeoutMs?: number;
  /** Stream output to the terminal as well as capturing it. */
  echo?: boolean;
  input?: string;
}

/** Runs a command without a shell. Never throws on a non-zero exit; check `code`. */
export function run(cmd: string, args: string[], opts: ExecOptions = {}): Promise<ExecResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const so: SpawnOptions = { cwd: opts.cwd, env: opts.env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] };
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(cmd, args, so);
    } catch (e) {
      resolve({ code: 127, stdout: '', stderr: String(e), ms: 0 });
      return;
    }
    let stdout = '';
    let stderr = '';
    let timer: NodeJS.Timeout | undefined;
    if (opts.timeoutMs) timer = setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs);
    child.stdout?.on('data', (d: Buffer) => {
      stdout += d.toString();
      if (opts.echo) process.stdout.write(d);
    });
    child.stderr?.on('data', (d: Buffer) => {
      stderr += d.toString();
      if (opts.echo) process.stderr.write(d);
    });
    child.on('error', (e) => {
      if (timer) clearTimeout(timer);
      resolve({ code: 127, stdout, stderr: stderr + String(e), ms: Date.now() - start });
    });
    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr, ms: Date.now() - start });
    });
    // a command that exits without reading its input must not crash us with EPIPE
    child.stdin?.on('error', () => {});
    if (opts.input !== undefined) child.stdin?.end(opts.input);
    else child.stdin?.end();
  });
}

/** Runs a shell command line (used for user-supplied `build` and `seed` hooks). */
export function sh(line: string, opts: ExecOptions = {}): Promise<ExecResult> {
  return run('/bin/sh', ['-c', line], opts);
}

export async function which(bin: string): Promise<string | null> {
  const r = await run('/usr/bin/which', [bin]);
  return r.code === 0 ? r.stdout.trim() : null;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
