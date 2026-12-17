import { type ChildProcess, spawn, spawnSync } from 'node:child_process';

import {
  ADAPTER_PROTOCOL,
  type AdapterKind,
  type AdapterRequest,
  type AdapterResponse,
  DEFAULT_TIMEOUTS,
  encodeRequest,
  type HandshakeResult,
  MAX_OUTPUT_BYTES,
  REQUIRED_OPS,
} from './protocol.js';
import { validateDef } from './schema.js';

/** A failed adapter call: an error response, a timeout, a crash or a protocol violation. */
export class AdapterError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly detail: { stderr?: string; retryable?: boolean } = {},
  ) {
    super(message);
  }
}

export interface CommandAdapterOptions {
  /** Shell command line, exactly as the user wrote it in the config. */
  command: string;
  kind: AdapterKind;
  cwd: string;
  env?: NodeJS.ProcessEnv;
  /** Per-call timeout; the handshake uses min(this, 15 s) unless `handshakeMs` is given. */
  timeoutMs?: number;
  handshakeMs?: number;
  /** Version string sent in the handshake. */
  clientVersion?: string;
  /** Protocol versions offered in the handshake (tests use this to prove an adapter refuses unknown versions). */
  protocols?: string[];
}

const tail = (s: string, n = 600) => (s.length > n ? `...${s.slice(-n)}` : s).trim();

/** Turns one raw stdout line into a validated response; throws AdapterError on anything that is not the protocol. */
export function decodeResponse(line: string, stderr = ''): AdapterResponse {
  let j: unknown;
  try {
    j = JSON.parse(line);
  } catch {
    throw new AdapterError(
      `the adapter wrote something that is not JSON on stdout (logs belong on stderr): ${tail(line, 120)}`,
      'protocol',
      { stderr: tail(stderr) },
    );
  }
  const errs = validateDef(j, 'Response');
  if (errs.length)
    throw new AdapterError(`the adapter's response is not a protocol response: ${errs[0]}`, 'protocol', {
      stderr: tail(stderr),
    });
  const r = j as AdapterResponse;
  if (r.ok && !('result' in r))
    throw new AdapterError('the adapter answered ok:true without a result', 'protocol', {
      stderr: tail(stderr),
    });
  if (!r.ok && !('error' in r))
    throw new AdapterError('the adapter answered ok:false without an error', 'protocol', {
      stderr: tail(stderr),
    });
  return r;
}

/** Checks a handshake result against what rwa asked for. Returns the handshake or throws. */
export function checkHandshake(kind: AdapterKind, res: AdapterResponse, stderr = ''): HandshakeResult {
  if (!res.ok)
    throw new AdapterError(`handshake refused: ${res.error.code}: ${res.error.message}`, res.error.code, {
      stderr: tail(stderr),
    });
  const errs = validateDef(res.result, 'HandshakeResult');
  if (errs.length)
    throw new AdapterError(`invalid handshake: ${errs[0]}`, 'protocol', { stderr: tail(stderr) });
  const h = res.result as unknown as HandshakeResult;
  if (h.kind !== kind)
    throw new AdapterError(
      `the command is a "${h.kind}" adapter but the config uses it as "${kind}"`,
      'protocol',
    );
  const missing = REQUIRED_OPS[kind].filter((op) => !h.capabilities.includes(op));
  if (missing.length)
    throw new AdapterError(
      `the ${kind} adapter does not declare the capabilities: ${missing.join(', ')}`,
      'protocol',
    );
  return h;
}

const handshakeRequest = (o: CommandAdapterOptions, id: number): AdapterRequest => ({
  protocol: ADAPTER_PROTOCOL,
  id,
  kind: o.kind,
  op: 'handshake',
  params: {
    protocols: o.protocols ?? [ADAPTER_PROTOCOL],
    client: { name: 'rwa', version: o.clientVersion ?? '0' },
  },
});

const childEnv = (o: CommandAdapterOptions): NodeJS.ProcessEnv => ({
  ...(o.env ?? process.env),
  RWA_ADAPTER_PROTOCOL: ADAPTER_PROTOCOL,
  RWA_ADAPTER_KIND: o.kind,
});

const live = new Set<ChildProcess>();
const killGroup = (c: ChildProcess, sig: NodeJS.Signals = 'SIGKILL') => {
  try {
    if (c.pid && process.platform !== 'win32') process.kill(-c.pid, sig);
    else c.kill(sig);
  } catch {
    /* already gone */
  }
};
process.on('exit', () => {
  for (const c of live) killGroup(c);
});

/**
 * One running adapter process. Requests are sent one at a time in order; every call has a timeout, and a timeout,
 * a crash or a protocol violation ends the session (the process group is killed).
 */
export class AdapterSession {
  private child!: ChildProcess;
  private buf = '';
  /** Characters read since the last request: the output limit is per call, so a session may serve any number of calls. */
  private bytes = 0;
  private stderr = '';
  private nextId = 1;
  private waiting?: { id: number; resolve: (r: AdapterResponse) => void; reject: (e: Error) => void };
  private queue: string[] = [];
  private dead?: AdapterError;
  private exited = false;
  private exitWaiters: (() => void)[] = [];
  handshake!: HandshakeResult;

  private constructor(private o: CommandAdapterOptions) {}

  /** Starts the command and performs the handshake. */
  static async open(o: CommandAdapterOptions): Promise<AdapterSession> {
    const s = new AdapterSession(o);
    s.spawn();
    try {
      const res = await s.send(
        'handshake',
        handshakeRequest(o, 0).params,
        Math.min(o.handshakeMs ?? DEFAULT_TIMEOUTS.handshake, o.timeoutMs ?? Infinity),
        0,
      );
      s.handshake = checkHandshake(o.kind, res, s.stderr);
    } catch (e) {
      await s.close();
      throw e;
    }
    return s;
  }

  /** Starts the command without the handshake (conformance runs use this to test the handshake itself). */
  static start(o: CommandAdapterOptions): AdapterSession {
    const s = new AdapterSession(o);
    s.spawn();
    return s;
  }

  get stderrTail(): string {
    return tail(this.stderr);
  }

  get hasExited(): boolean {
    return this.exited;
  }

  private spawn(): void {
    const c = spawn(this.o.command, {
      shell: true,
      cwd: this.o.cwd,
      env: childEnv(this.o),
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    this.child = c;
    live.add(c);
    c.stdout?.setEncoding('utf8');
    c.stdout?.on('data', (d: string) => this.onData(d));
    c.stderr?.setEncoding('utf8');
    c.stderr?.on('data', (d: string) => {
      this.stderr = (this.stderr + d).slice(-8000);
    });
    c.stdin?.on('error', () => {});
    c.on('error', (e) =>
      this.fail(new AdapterError(`could not start the adapter: ${e.message}`, 'unavailable')),
    );
    c.on('close', (code, sig) => {
      live.delete(c);
      this.exited = true;
      this.fail(
        new AdapterError(
          `the adapter exited${code !== null ? ` with code ${code}` : ` (signal ${sig})`} before answering${this.stderr ? `: ${tail(this.stderr, 300)}` : ''}`,
          code === 127 ? 'unavailable' : 'crashed',
          { stderr: tail(this.stderr) },
        ),
      );
      for (const w of this.exitWaiters.splice(0)) w();
    });
  }

  private fail(e: AdapterError): void {
    if (this.dead) return;
    this.dead = e;
    const w = this.waiting;
    this.waiting = undefined;
    w?.reject(e);
  }

  private onData(d: string): void {
    this.bytes += d.length;
    if (this.bytes > MAX_OUTPUT_BYTES) {
      this.fail(
        new AdapterError(
          `the adapter wrote more than ${MAX_OUTPUT_BYTES / 1024 / 1024} MB to stdout for one call`,
          'protocol',
        ),
      );
      killGroup(this.child);
      return;
    }
    this.buf += d;
    let i = this.buf.indexOf('\n');
    while (i >= 0) {
      const line = this.buf.slice(0, i).replace(/\r$/, '');
      this.buf = this.buf.slice(i + 1);
      if (line.trim()) this.onLine(line);
      i = this.buf.indexOf('\n');
    }
  }

  private onLine(line: string): void {
    const w = this.waiting;
    if (!w) {
      this.queue.push(line);
      return;
    }
    try {
      const r = decodeResponse(line, this.stderr);
      if (r.id !== w.id)
        throw new AdapterError(`response id ${r.id} does not match request id ${w.id}`, 'protocol');
      this.waiting = undefined;
      w.resolve(r);
    } catch (e) {
      this.waiting = undefined;
      this.dead = e as AdapterError;
      w.reject(e as Error);
      killGroup(this.child);
    }
  }

  /** Sends one raw request line and waits for its response (also used by conformance to send malformed requests). */
  private send(
    op: string,
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    id = this.nextId++,
  ): Promise<AdapterResponse> {
    return this.sendRaw(
      encodeRequest({ protocol: ADAPTER_PROTOCOL, id, kind: this.o.kind, op, params }),
      id,
      timeoutMs,
    );
  }

  /** Low-level: write `line` (must end with a newline) and wait for the response with this id. */
  sendRaw(line: string, id: number, timeoutMs: number): Promise<AdapterResponse> {
    if (this.dead) return Promise.reject(this.dead);
    return new Promise<AdapterResponse>((resolve, reject) => {
      const timer = Number.isFinite(timeoutMs)
        ? setTimeout(() => {
            const e = new AdapterError(
              `the adapter did not answer within ${Math.round(timeoutMs / 1000)} s`,
              'timeout',
              {
                stderr: tail(this.stderr),
                retryable: true,
              },
            );
            this.fail(e);
            killGroup(this.child);
          }, timeoutMs)
        : undefined;
      this.waiting = {
        id,
        resolve: (r) => {
          if (timer) clearTimeout(timer);
          resolve(r);
        },
        reject: (e) => {
          if (timer) clearTimeout(timer);
          reject(e);
        },
      };
      this.bytes = this.buf.length;
      this.child.stdin?.write(line);
      const q = this.queue.shift();
      if (q !== undefined) this.onLine(q);
    });
  }

  /** The id the next `call` will use. */
  peekId(): number {
    return this.nextId;
  }

  /** Calls an operation and returns its result; an error response becomes an AdapterError with the adapter's code. */
  async call(
    op: string,
    params: Record<string, unknown> = {},
    timeoutMs = this.o.timeoutMs ?? DEFAULT_TIMEOUTS.call,
  ): Promise<Record<string, unknown>> {
    const r = await this.send(op, params, timeoutMs);
    if (!r.ok)
      throw new AdapterError(`${op}: ${r.error.code}: ${r.error.message}`, r.error.code, {
        retryable: r.error.retryable,
        stderr: tail(this.stderr),
      });
    return r.result;
  }

  /** Like `call` but returns the raw response (conformance inspects error responses). */
  callRaw(
    op: string,
    params: Record<string, unknown> = {},
    timeoutMs = this.o.timeoutMs ?? DEFAULT_TIMEOUTS.call,
  ) {
    return this.send(op, params, timeoutMs);
  }

  /** Closes stdin, waits for the process to end (2 s), then kills its process group. Returns whether it ended by itself. */
  async close(graceMs: number = DEFAULT_TIMEOUTS.close): Promise<boolean> {
    if (this.exited) return true;
    this.child.stdin?.end();
    const done = new Promise<boolean>((resolve) => {
      const t = setTimeout(() => {
        killGroup(this.child);
        resolve(false);
      }, graceMs);
      this.exitWaiters.push(() => {
        clearTimeout(t);
        resolve(true);
      });
    });
    const byItself = await done;
    if (!this.exited) await new Promise<void>((r) => this.exitWaiters.push(r));
    return byItself;
  }
}

/**
 * Synchronous one-shot: handshake plus one call, then EOF. For adapters whose callers cannot await (corpus importers).
 * The adapter must read both request lines and answer them in order.
 */
export function callOnceSync(
  o: CommandAdapterOptions,
  op: string,
  params: Record<string, unknown>,
): Record<string, unknown> {
  const input =
    encodeRequest(handshakeRequest(o, 0)) +
    encodeRequest({ protocol: ADAPTER_PROTOCOL, id: 1, kind: o.kind, op, params });
  const r = spawnSync(o.command, {
    shell: true,
    cwd: o.cwd,
    env: childEnv(o),
    input,
    encoding: 'utf8',
    timeout: o.timeoutMs ?? DEFAULT_TIMEOUTS.call,
    maxBuffer: MAX_OUTPUT_BYTES,
    killSignal: 'SIGKILL',
  });
  const stderr = r.stderr ?? '';
  if (r.error) {
    const timedOut = (r.error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
    throw new AdapterError(
      timedOut
        ? `the adapter did not answer within ${Math.round((o.timeoutMs ?? DEFAULT_TIMEOUTS.call) / 1000)} s`
        : `could not run the adapter: ${r.error.message}`,
      timedOut ? 'timeout' : 'unavailable',
      { stderr: tail(stderr) },
    );
  }
  const lines = (r.stdout ?? '')
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim());
  if (lines.length < 2)
    throw new AdapterError(
      `the adapter exited with code ${r.status} after ${lines.length} response(s), expected 2${stderr ? `: ${tail(stderr, 300)}` : ''}`,
      r.status === 127 ? 'unavailable' : 'crashed',
      { stderr: tail(stderr) },
    );
  const hs = decodeResponse(lines[0], stderr);
  if (hs.id !== 0) throw new AdapterError(`handshake response has id ${hs.id}, expected 0`, 'protocol');
  checkHandshake(o.kind, hs, stderr);
  const res = decodeResponse(lines[1], stderr);
  if (res.id !== 1) throw new AdapterError(`response has id ${res.id}, expected 1`, 'protocol');
  if (!res.ok)
    throw new AdapterError(`${op}: ${res.error.code}: ${res.error.message}`, res.error.code, {
      retryable: res.error.retryable,
      stderr: tail(stderr),
    });
  return res.result;
}

/** Sessions shared by calls that cannot own one (database queries): one process per command line and folder. */
const pool = new Map<string, Promise<AdapterSession>>();

export function pooledSession(o: CommandAdapterOptions): Promise<AdapterSession> {
  const key = `${o.kind}\u0000${o.cwd}\u0000${o.command}`;
  let p = pool.get(key);
  if (!p) {
    p = AdapterSession.open(o);
    p.catch(() => pool.delete(key));
    pool.set(key, p);
  }
  return p.then((s) => {
    if (s.hasExited) {
      pool.delete(key);
      return pooledSession(o);
    }
    return s;
  });
}

/** Ends every pooled session (call when a run is over). */
export async function closePooledSessions(): Promise<void> {
  const all = [...pool.values()];
  pool.clear();
  await Promise.all(all.map((p) => p.then((s) => s.close()).catch(() => {})));
}
