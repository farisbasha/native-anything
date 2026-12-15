import { Hono } from 'hono';
import { articles } from './routes/articles.js';
import { auth } from './routes/auth.js';
import { comments } from './routes/comments.js';
import { data } from './routes/data.js';
import { profiles } from './routes/profiles.js';
import { users } from './routes/users.js';

/**
 * @hono/node-server adds `Content-Type: text/plain` to every response that has none. Next.js sends no content type
 * on an empty 405 or 500. This marker header tells server.ts to drop the content type (and itself) before sending.
 */
export const NO_CT = { 'x-rwa-no-content-type': '1' };

export function createApp() {
  const app = new Hono();
  const routers = [auth, users, articles, comments, profiles, data];
  for (const r of routers) app.route('/', r);

  // Next.js answers 405 (empty body, no content type) when a route file exists but does not export the method,
  // OPTIONS included. Hono answers 404 for a path whose method does not match, so list the known paths again.
  // Hono's router can tell: `app.routes` holds every registered path.
  const paths = new Set(app.routes.map((r) => r.path));
  for (const p of paths) app.all(p, () => new Response(null, { status: 405, headers: NO_CT }));

  // An unknown path gets Next.js's 404 page (status and content type are what clients see).
  app.notFound((c) => c.html('<!DOCTYPE html><title>404: This page could not be found.</title>', 404));
  // Uncaught handler errors: empty 500, like a Next.js route handler that throws.
  app.onError((err) => {
    console.error(err);
    return new Response(null, { status: 500, headers: NO_CT });
  });
  return app;
}
