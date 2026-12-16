import express from 'express';
import { methodNotAllowed, optionsNotAllowed } from './lib/http.js';
import { articles } from './routes/articles.js';
import { auth } from './routes/auth.js';
import { comments } from './routes/comments.js';
import { data } from './routes/data.js';
import { profiles } from './routes/profiles.js';
import { users } from './routes/users.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  // Bodies are read as text and parsed by the handlers: Next.js route handlers call `req.json()` / `req.formData()`
  // themselves and ignore the request content type.
  app.use(express.text({ type: () => true, limit: '1mb' }));
  const routers = [auth, users, articles, comments, profiles, data];
  app.use(optionsNotAllowed(routers));
  for (const r of routers) app.use(r);
  app.use(methodNotAllowed(routers));

  // An unknown path gets Next.js's 404 page (status and content type are what clients see).
  app.use((_req, res) => {
    res.status(404).set('Content-Type', 'text/html; charset=utf-8').send('<!DOCTYPE html><title>404: This page could not be found.</title>');
  });
  // Uncaught handler errors: empty 500, like a Next.js route handler that throws.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).end();
  });
  return app;
}
