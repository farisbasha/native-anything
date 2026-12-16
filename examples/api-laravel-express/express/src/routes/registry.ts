import type { RequestHandler, Router } from 'express';
import { HttpError } from '../http/errors.js';

type Method = 'get' | 'post' | 'put' | 'delete';
const table: { method: Method; path: string }[] = [];

/** Registers a route and remembers it, so a known path with the wrong method answers 405 + Allow (Symfony routing). */
export function route(r: Router, method: Method, path: string, ...handlers: RequestHandler[]) {
  table.push({ method, path });
  r[method](path, ...handlers);
}

export function methodNotAllowed(r: Router) {
  const paths = [...new Set(table.map((t) => t.path))];
  for (const p of paths) {
    const allow: string[] = [];
    for (const t of table.filter((x) => x.path === p)) {
      allow.push(t.method.toUpperCase());
      if (t.method === 'get') allow.push('HEAD');
    }
    // Symfony's MethodNotAllowedHttpException message as Laravel renders it
    r.all(p, (req, _res, next) =>
      next(
        new HttpError(405, `The ${req.method} method is not supported for this route. Supported methods: ${allow.join(', ')}.`, {
          Allow: allow.join(', '),
        }),
      ),
    );
  }
}
