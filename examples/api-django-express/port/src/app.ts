import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { Knex } from 'knex';
import { tokenAuth } from './auth.js';
import { config } from './config.js';
import { createEvents, type Events, type Mailer, smtpMailer } from './events.js';
import { Reply, htmlNotFound, htmlServerError, methodNotAllowed, resourceFromPath } from './errors.js';
import { articlesRoutes } from './routes/articles.js';
import { commentsRoutes } from './routes/comments.js';
import { type Deps, type Route } from './routes/registry.js';
import { usersRoutes } from './routes/users.js';

export interface AppOptions {
  db: Knex;
  mailer?: Mailer;
  events?: Events;
  secret?: string;
  pbkdf2Iterations?: number;
  accessSeconds?: number;
  sessionSeconds?: number;
}

/** One entry per distinct Ninja path, in router order (the first match wins): `config/urls.py` and the three routers */
const ROUTES: Route[] = [...usersRoutes, ...articlesRoutes, ...commentsRoutes];
const PATHS = (() => {
  const byPath = new Map<string, { re: RegExp; names: string[]; methods: Map<string, Route> }>();
  for (const r of ROUTES) {
    let p = byPath.get(r.path);
    if (!p) {
      const names: string[] = [];
      const re = new RegExp(`^/api${r.path.replace(/:(\w+)/g, (_m, n: string) => (names.push(n), '([^/]+)'))}$`);
      p = { re, names, methods: new Map() };
      byPath.set(r.path, p);
    }
    p.methods.set(r.method, r);
  }
  return [...byPath.values()];
})();

/** Django resolves the URL after the WSGI server has percent-decoded it */
function decodePath(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function send(res: Response, r: Reply): void {
  for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v);
  if (r.status === 204) {
    // Express strips the content type of a 204; Django keeps `text/html; charset=utf-8`
    res.writeHead(204, { ...r.headers, 'Content-Type': 'text/html; charset=utf-8' }).end();
    return;
  }
  if (r.kind === 'json') res.status(r.status).type('application/json; charset=utf-8').send(JSON.stringify(r.body));
  else res.status(r.status).type('text/html; charset=utf-8').send(r.body as string);
}

/** Django: `NinjaAPI` URL resolution, authentication, the exception handlers and the HTML error pages. */
export function createApp(opts: AppOptions) {
  const events = opts.events ?? createEvents(opts.mailer ?? smtpMailer(), config.webhookUrl);
  const deps: Deps = {
    db: opts.db,
    secret: opts.secret ?? config.jwtSecret,
    events,
    pbkdf2Iterations: opts.pbkdf2Iterations ?? config.pbkdf2Iterations,
    accessSeconds: opts.accessSeconds ?? config.jwtAccessSeconds,
    sessionSeconds: opts.sessionSeconds ?? config.sessionSeconds,
  };
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.use(djangoSecurityHeaders, djangoCors);
  // the body is read as raw bytes whatever the content type: Ninja parses `request.body` as JSON itself
  app.use(express.raw({ type: () => true, limit: '10mb' }));
  app.use(async (req: Request, res: Response) => {
    try {
      send(res, await dispatch(req, deps));
    } catch (e) {
      send(res, fail(e, req));
    }
  });
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => send(res, fail(err, req)));
  return app;
}

/**
 * `SecurityMiddleware` and `XFrameOptionsMiddleware` with Django 5.2's defaults (`SECURE_CONTENT_TYPE_NOSNIFF`,
 * `SECURE_REFERRER_POLICY = "same-origin"`, `SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"`,
 * `X_FRAME_OPTIONS = "DENY"`; HSTS is off without `SECURE_HSTS_SECONDS`). helmet with only those four on: its other
 * defaults (CSP, CORP, HSTS, Origin-Agent-Cluster...) are headers the original never sends. Rule headers.01.
 */
const djangoSecurityHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: false,
  originAgentCluster: false,
  referrerPolicy: { policy: 'same-origin' },
  strictTransportSecurity: false,
  xContentTypeOptions: true,
  xDnsPrefetchControl: false,
  xDownloadOptions: false,
  xFrameOptions: { action: 'deny' },
  xPermittedCrossDomainPolicies: false,
  xPoweredBy: false,
  xXssProtection: false,
});

/**
 * django-cors-headers with `CORS_ORIGIN_ALLOW_ALL = True`: `Vary: origin` on every answer, with or without an
 * `Origin`, and `Access-Control-Allow-Origin: *` only when the request has one. The `cors` package differs on both
 * (it sends `*` without an `Origin` and no `Vary` for `*`). Rule headers.02.
 */
function djangoCors(req: Request, res: Response, next: NextFunction): void {
  res.vary('origin');
  if (req.headers.origin !== undefined) res.setHeader('Access-Control-Allow-Origin', '*');
  next();
}

function fail(e: unknown, req: Request): Reply {
  if (e instanceof Reply) {
    if (e.forbiddenFromPath) return new Reply(403, { errors: { [resourceFromPath(decodePath(req.path))]: ['forbidden'] } });
    return e;
  }
  // an unhandled exception: Django logs it and answers its HTML 500 page
  console.error(e);
  return htmlServerError();
}

async function dispatch(req: Request, deps: Deps): Promise<Reply> {
  const path = decodePath(req.path);
  for (const p of PATHS) {
    const m = p.re.exec(path);
    if (!m) continue;
    const route = p.methods.get(req.method);
    if (!route) return methodNotAllowed([...p.methods.keys()]);
    req.params = Object.fromEntries(p.names.map((n, i) => [n, m[i + 1] as string]));
    // authentication runs before the body and the query are read
    const user = await tokenAuth(req, route.auth, deps);
    const out = await route.handler({ req, user, deps });
    if (out.empty) return new Reply(out.status, '', 'html');
    return new Reply(out.status, out.body);
  }
  return htmlNotFound();
}
