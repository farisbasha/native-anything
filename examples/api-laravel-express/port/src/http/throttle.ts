import type { NextFunction, Request, Response } from 'express';
import type { Knex } from 'knex';
import { currentUser } from './auth.js';
import { HttpError } from './errors.js';

/** Laravel `throttle:api`: N requests per minute per user id (or client IP when anonymous). */
export function throttle(db: Knex, secret: string, perMinute: number) {
  const windows = new Map<string, { start: number; hits: number }>();
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = await currentUser(req, db, secret);
    const key = user ? `u${user.id}` : `ip${req.ip}`;
    const t = Date.now();
    let w = windows.get(key);
    if (!w || t - w.start >= 60_000) windows.set(key, (w = { start: t, hits: 0 }));
    w.hits++;
    res.setHeader('X-RateLimit-Limit', String(perMinute));
    if (w.hits > perMinute) {
      const retry = Math.max(1, Math.ceil((w.start + 60_000 - t) / 1000));
      return next(new HttpError(429, 'Too Many Requests.', { 'Retry-After': String(retry), 'X-RateLimit-Remaining': '0' }));
    }
    res.setHeader('X-RateLimit-Remaining', String(perMinute - w.hits));
    next();
  };
}
