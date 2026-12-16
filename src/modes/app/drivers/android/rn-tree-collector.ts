import crypto from 'node:crypto';
import http from 'node:http';

import { isRnDump, type RnDump } from '../../structural/adapters/rn-tree.js';

/**
 * Host side of the in-app tree source (`rwa-rn-tree`, see docs/rn-tree.md). The app polls
 * `GET /request`; this server answers `{id}` when somebody called `request()`, then receives the dump as
 * `POST /tree?id=<id>`. The phone reaches the server through `adb reverse tcp:<port> tcp:<port>`.
 * Binds to 127.0.0.1 only.
 */
export interface TreeCollector {
  port: number;
  /** Asks the app for a dump and waits for it. Rejects on timeout or when the app reports an error. */
  request(timeoutMs?: number): Promise<RnDump>;
  /** true once the app has polled at least once (the module is running). */
  seen(): boolean;
  close(): Promise<void>;
}

export async function startCollector(port = 8099): Promise<TreeCollector> {
  let waiting: { id: string; resolve: (d: RnDump) => void; reject: (e: Error) => void } | null = null;
  let announced = false;
  let polled = false;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/request') {
      polled = true;
      if (waiting && !announced) {
        announced = true;
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: waiting.id }));
      } else res.writeHead(204).end();
      return;
    }
    if (req.method === 'POST' && url.pathname === '/tree') {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(204).end();
        const w = waiting;
        if (!w || w.id !== url.searchParams.get('id')) return;
        waiting = null;
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
          if (isRnDump(body)) w.resolve(body);
          else
            w.reject(
              new Error(`the app answered with an error: ${(body as { error?: string }).error ?? 'unknown'}`),
            );
        } catch (e) {
          w.reject(e instanceof Error ? e : new Error(String(e)));
        }
      });
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const bound = (server.address() as { port: number }).port;
  return {
    port: bound,
    seen: () => polled,
    request(timeoutMs = 10000) {
      if (waiting) return Promise.reject(new Error('a dump is already being requested'));
      return new Promise<RnDump>((resolve, reject) => {
        const id = crypto.randomBytes(6).toString('hex');
        announced = false;
        const timer = setTimeout(() => {
          waiting = null;
          reject(
            new Error(
              `no tree from the app within ${timeoutMs} ms (is RwaTreeRoot mounted and EXPO_PUBLIC_RWA_TREE=1 set?)`,
            ),
          );
        }, timeoutMs);
        waiting = {
          id,
          resolve: (d) => {
            clearTimeout(timer);
            resolve(d);
          },
          reject: (e) => {
            clearTimeout(timer);
            reject(e);
          },
        };
      });
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
