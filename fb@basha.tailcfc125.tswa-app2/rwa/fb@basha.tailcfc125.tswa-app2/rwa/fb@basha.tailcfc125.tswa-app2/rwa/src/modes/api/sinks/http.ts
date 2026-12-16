import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { SinkEvent } from '../types.js';

/** Accepts any request (webhooks, outbound API calls) and answers 200 `{"ok":true}`; records method, path and body. */
export class HttpSink {
  private server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
    });
    req.on('end', () => {
      let body: unknown = raw || undefined;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        /* keep text */
      }
      this.events.push({ kind: 'http', method: req.method ?? 'GET', path: req.url ?? '/', body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  events: SinkEvent[] = [];
  port = 0;

  async start(host = '127.0.0.1', port = 0): Promise<number> {
    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(port, host, resolve);
    });
    this.port = (this.server.address() as AddressInfo).port;
    return this.port;
  }

  stop(): Promise<void> {
    this.server.closeAllConnections?.();
    return new Promise((r) => this.server.close(() => r()));
  }
}
