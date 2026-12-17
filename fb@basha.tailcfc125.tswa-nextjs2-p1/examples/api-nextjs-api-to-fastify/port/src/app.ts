import Fastify from 'fastify';
import { pathMatcher, rawTextBodies } from './lib/http.js';
import { articles } from './routes/articles.js';
import { auth } from './routes/auth.js';
import { comments } from './routes/comments.js';
import { data } from './routes/data.js';
import { profiles } from './routes/profiles.js';
import { users } from './routes/users.js';

export function createApp() {
  const app = Fastify({ bodyLimit: 1024 * 1024 });
  rawTextBodies(app);
  const isKnownPath = pathMatcher(app);
  for (const r of [auth, users, articles, comments, profiles, data]) app.register(r);

  // Unknown path: Next.js's 404 page (status and content type are what clients see). A known path with a method
  // the route file does not export: 405 with no body, no content type.
  app.setNotFoundHandler((req, reply) => {
    const path = req.url.split('?')[0];
    if (isKnownPath(path)) return reply.code(405).send();
    return reply.code(404).type('text/html; charset=utf-8').send('<!DOCTYPE html><title>404: This page could not be found.</title>');
  });
  // Uncaught handler errors: empty 500, like a Next.js route handler that throws.
  app.setErrorHandler((err, _req, reply) => {
    console.error(err);
    return reply.code(500).send();
  });
  return app;
}
