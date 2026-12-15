import { type ChildProcess, spawn } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';

/**
 * Minimal Chrome DevTools Protocol client over `--remote-debugging-pipe` (fd 3 = to Chrome,
 * fd 4 = from Chrome, NUL-delimited JSON). No WebSocket and no dependency, so it behaves the
 * same on Node 20 and 22.
 */
export class CdpConnection {
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private listeners = new Map<string, Set<(params: unknown, sessionId?: string) => void>>();
  private buffer = '';
  closed = false;

  constructor(
    private readonly out: Writable,
    input: Readable,
    child?: ChildProcess,
  ) {
    input.setEncoding('utf8');
    input.on('data', (chunk: string) => this.onData(chunk));
    input.on('close', () => this.onClose());
    child?.on('exit', () => this.onClose());
  }

  private onClose(): void {
    this.closed = true;
    for (const p of this.pending.values()) p.reject(new Error('Chrome closed the DevTools pipe'));
    this.pending.clear();
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let idx = this.buffer.indexOf('\0');
    while (idx >= 0) {
      const raw = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 1);
      if (raw) this.onMessage(JSON.parse(raw) as Record<string, unknown>);
      idx = this.buffer.indexOf('\0');
    }
  }

  private onMessage(msg: Record<string, unknown>): void {
    if (typeof msg.id === 'number') {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      const err = msg.error as { message?: string } | undefined;
      if (err) p.reject(new Error(`CDP error: ${err.message ?? JSON.stringify(err)}`));
      else p.resolve(msg.result);
      return;
    }
    if (typeof msg.method === 'string') {
      for (const fn of this.listeners.get(msg.method) ?? [])
        fn(msg.params, msg.sessionId as string | undefined);
    }
  }

  send<T = Record<string, unknown>>(
    method: string,
    params: Record<string, unknown> = {},
    sessionId?: string,
    timeoutMs = 30_000,
  ): Promise<T> {
    if (this.closed) return Promise.reject(new Error('DevTools pipe is closed'));
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v as T);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.out.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  on(method: string, fn: (params: unknown, sessionId?: string) => void): () => void {
    let set = this.listeners.get(method);
    if (!set) {
      set = new Set();
      this.listeners.set(method, set);
    }
    const mine = set;
    mine.add(fn);
    return () => {
      mine.delete(fn);
    };
  }

  /** Resolves on the next event of this kind (optionally filtered), or rejects on timeout. */
  waitFor(method: string, timeoutMs = 15_000, match?: (params: unknown) => boolean): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`timed out waiting for ${method}`));
      }, timeoutMs);
      const off = this.on(method, (params) => {
        if (match && !match(params)) return;
        clearTimeout(timer);
        off();
        resolve(params);
      });
    });
  }
}

/** Spawns Chrome with the pipe attached. The caller owns the child and must kill it. */
export function spawnChrome(
  binary: string,
  args: string[],
): { child: ChildProcess; cdp: CdpConnection; stderrTail: () => string } {
  const child = spawn(binary, [...args, '--remote-debugging-pipe'], {
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
  });
  // Keep the last few KB of Chrome's stderr so a failed start can say why.
  let tail = '';
  child.stderr?.on('data', (d: Buffer) => {
    tail = (tail + d.toString('utf8')).slice(-4000);
  });
  const toChrome = child.stdio[3] as Writable;
  const fromChrome = child.stdio[4] as Readable;
  return { child, cdp: new CdpConnection(toChrome, fromChrome, child), stderrTail: () => tail.trim() };
}
