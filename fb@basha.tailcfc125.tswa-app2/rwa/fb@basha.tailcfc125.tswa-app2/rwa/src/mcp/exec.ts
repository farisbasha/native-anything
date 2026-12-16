import { spawn } from 'node:child_process';
import path from 'node:path';

export interface CliResult {
  code: number | null;
  stdout: string;
  stderr: string;
  cancelled: boolean;
}

/** The rwa CLI next to this file (dist/src/cli.js after a build). Overridable for tests. */
export const cliPath = (): string =>
  process.env.RWA_MCP_CLI ?? path.resolve(import.meta.dirname, '../cli.js');

/**
 * Runs the rwa CLI as a child process. Long runs (simulator, device, backends) go through the CLI so the
 * MCP server and the command line can never disagree. stderr lines are forwarded to `onLine` (progress);
 * abort sends SIGTERM, then SIGKILL after 3 s.
 */
export function runCli(
  args: string[],
  o: { cwd: string; signal: AbortSignal; onLine?: (line: string) => void; timeoutMs?: number },
): Promise<CliResult> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath(), ...args], {
      cwd: o.cwd,
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let buf = '';
    let cancelled = false;
    let killTimer: NodeJS.Timeout | undefined;
    const kill = () => {
      cancelled = true;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => child.kill('SIGKILL'), 3000);
    };
    if (o.signal.aborted) kill();
    o.signal.addEventListener('abort', kill, { once: true });
    const timeout = setTimeout(kill, o.timeoutMs ?? 30 * 60 * 1000);
    child.stdout.on('data', (d: Buffer) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d: Buffer) => {
      const s = d.toString();
      stderr += s;
      buf += s;
      let i = buf.indexOf('\n');
      while (i >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) o.onLine?.(line);
        i = buf.indexOf('\n');
      }
    });
    const done = (code: number | null) => {
      clearTimeout(timeout);
      if (killTimer) clearTimeout(killTimer);
      resolve({ code, stdout, stderr, cancelled });
    };
    child.on('error', (e) => {
      stderr += String(e);
      done(1);
    });
    child.on('close', done);
  });
}
