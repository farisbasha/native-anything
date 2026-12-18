import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';

/** `await req.json()` of a Next.js route handler: parses the raw body whatever the content type says; throws on bad JSON. */
// biome-ignore lint/suspicious/noExplicitAny: bodies are untrusted JSON, validated by zod or used loosely like the original
export function readJson(req: Request): any {
  const raw = typeof req.body === 'string' ? req.body : '';
  return JSON.parse(raw);
}

/** Express 4 does not catch async errors; Next.js turned them into an empty 500, so do the same. */
export const h =
  (fn: (req: Request, res: Response) => Promise<void> | void): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

/**
 * Next.js answers 405 (empty body, no content type) when a route handler file exports other methods than the one
 * called, OPTIONS included. Express would answer 404, or 200 for OPTIONS. Mount this after the routers; for OPTIONS
 * mount `preflight` before them.
 */
export function methodNotAllowed(routers: Router[]): RequestHandler {
  return (req, res, next) => {
    if (matches(routers, req.path)) return void res.status(405).end();
    next();
  };
}

export function optionsNotAllowed(routers: Router[]): RequestHandler {
  return (req, res, next) => {
    if (req.method === 'OPTIONS' && matches(routers, req.path)) return void res.status(405).end();
    next();
  };
}

function matches(routers: Router[], path: string): boolean {
  for (const r of routers)
    for (const layer of r.stack as unknown as Array<{ route?: unknown; match(p: string): boolean }>)
      if (layer.route && layer.match(path)) return true;
  return false;
}

/**
 * `getBody()` of next-auth 4.24 (`next/utils.js`), which the App Router handler `[...nextauth]/route.ts` calls: a POST
 * body is parsed as JSON when the content type contains `application/json` (bad JSON throws, so the route answers an
 * empty 500), as a form when it contains `application/x-www-form-urlencoded`, and is `undefined` for any other or no
 * content type. NextAuth then sees no `csrfToken` and redirects to `?csrf=true`.
 */
// biome-ignore lint/suspicious/noExplicitAny: like the original, the fields are used loosely
export function nextAuthBody(req: Request): Record<string, any> | undefined {
  if (req.method !== 'POST') return undefined;
  const type = req.headers['content-type'] ?? '';
  const raw = typeof req.body === 'string' ? req.body : '';
  if (type.includes('application/json')) return JSON.parse(raw);
  if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return undefined;
}
