import type { FastifyInstance, FastifyRequest } from 'fastify';

/** `await req.json()` of a Next.js route handler: parses the raw body whatever the content type says; throws on bad JSON. */
// biome-ignore lint/suspicious/noExplicitAny: bodies are untrusted JSON, validated by zod or used loosely like the original
export function readJson(req: FastifyRequest): any {
  const raw = typeof req.body === 'string' ? req.body : '';
  return JSON.parse(raw);
}

/**
 * Bodies are read as text and parsed by the handlers: Next.js route handlers call `req.json()` / `req.formData()`
 * themselves and ignore the request content type. Fastify would answer 415 or 400 for other types or bad JSON.
 */
export function rawTextBodies(app: FastifyInstance): void {
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('*', { parseAs: 'string' }, (_req, body, done) => done(null, body));
}

/**
 * Next.js answers 405 (empty body, no content type) when a route handler file exists but does not export the method
 * called, OPTIONS included. Fastify sends every such request to the not-found handler, so remember each registered
 * path (the `onRoute` hook sees them all) and ask it there.
 */
export function pathMatcher(app: FastifyInstance): (path: string) => boolean {
  const known: RegExp[] = [];
  app.addHook('onRoute', (route) => {
    known.push(new RegExp(`^${route.url.replace(/:[A-Za-z0-9_]+/g, '[^/]+')}$`));
  });
  return (path) => known.some((re) => re.test(path));
}

/**
 * `getBody()` of next-auth 4.24 (`next/utils.js`), which the App Router handler `[...nextauth]/route.ts` calls: a POST
 * body is parsed as JSON when the content type contains `application/json` (bad JSON throws, so the route answers an
 * empty 500), as a form when it contains `application/x-www-form-urlencoded`, and is `undefined` for any other or no
 * content type. NextAuth then sees no `csrfToken` and redirects to `?csrf=true`.
 */
// biome-ignore lint/suspicious/noExplicitAny: like the original, the fields are used loosely
export function nextAuthBody(req: FastifyRequest): Record<string, any> | undefined {
  if (req.method !== 'POST') return undefined;
  const type = req.headers['content-type'] ?? '';
  const raw = typeof req.body === 'string' ? req.body : '';
  if (type.includes('application/json')) return JSON.parse(raw);
  if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return undefined;
}
