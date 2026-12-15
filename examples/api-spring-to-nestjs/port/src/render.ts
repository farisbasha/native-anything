import type { Request, Response } from 'express';
import { BOOT_REASON, HttpFail, bootError } from './http';

function sendJson(res: Response, status: number, body: unknown): void {
  const buf = Buffer.from(JSON.stringify(body));
  res.status(status);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Length', String(buf.length));
  res.end(buf);
}

/** Spring Boot's /error page: timestamp, status, reason, path. No message (server.error.include-message=never). */
function bootErrorBody(req: Request, status: number): unknown {
  return {
    timestamp: new Date().toISOString().replace('Z', '+00:00'),
    status,
    error: BOOT_REASON[status] ?? 'Error',
    path: req.originalUrl.split('?')[0],
  };
}

export function sendFail(req: Request, res: Response, e: HttpFail): void {
  for (const [k, v] of Object.entries(e.headers)) res.setHeader(k, v);
  const body = e.body as { __bootError?: boolean } | undefined;
  if (body && body.__bootError) return sendJson(res, e.status, bootErrorBody(req, e.status));
  if (body === undefined) {
    res.status(e.status).end();
    return;
  }
  sendJson(res, e.status, body);
}

export const internalError = (): HttpFail => bootError(500);
