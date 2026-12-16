import type { NextFunction, Request, RequestHandler, Response } from 'express';
import express from 'express';

declare module 'express-serve-static-core' {
  interface Request {
    /** Laravel `$request->input()`: body (JSON or form) merged with the query string, body wins. */
    input: Record<string, unknown>;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isJson = (ct: string | undefined) => !!ct && /[/+]json/i.test(ct);

/** Laravel TrimStrings (except password fields) and ConvertEmptyStringsToNull, applied recursively. */
const TRIM_EXCEPT = new Set(['current_password', 'password', 'password_confirmation']);
function clean(v: unknown, key = ''): unknown {
  if (typeof v === 'string') {
    const t = TRIM_EXCEPT.has(key) ? v : v.replace(/^[\s​﻿]+|[\s​﻿]+$/gu, '');
    return t === '' ? null : t;
  }
  if (Array.isArray(v)) return v.map((x) => clean(x));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x, k)]));
  return v;
}

/**
 * Body parsing the way Laravel does it: JSON only when the content type says so, and a body that does not
 * parse is simply empty input (not an error).
 */
export const parseInput = (): RequestHandler[] => [
  express.urlencoded({ extended: true, limit: '10mb' }),
  express.raw({ type: (req) => isJson(req.headers['content-type']), limit: '10mb' }),
  (req: Request, _res: Response, next: NextFunction) => {
    let body: Record<string, unknown> = {};
    if (Buffer.isBuffer(req.body)) {
      try {
        const parsed: unknown = JSON.parse(req.body.toString('utf8'));
        body = Array.isArray(parsed) || isObj(parsed) ? (parsed as Record<string, unknown>) : parsed == null ? {} : { 0: parsed };
      } catch {
        body = {};
      }
    } else if (isObj(req.body)) body = req.body;
    const query = isObj(req.query) ? (req.query as Record<string, unknown>) : {};
    req.input = clean({ ...query, ...body }) as Record<string, unknown>;
    next();
  },
];

/** Laravel `Arr::wrap`: null -> [], scalar -> [scalar], array/object kept. */
export const wrap = (v: unknown): unknown => (v === null || v === undefined ? {} : Array.isArray(v) || isObj(v) ? v : { 0: v });
