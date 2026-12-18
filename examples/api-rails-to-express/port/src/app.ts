import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { Ctx, Unauthorized } from './http/ctx.js';
import { answeredBy, railsFrame, userIdCookie } from './http/frame.js';
import { buildParams } from './http/params.js';
import { tokenEndpoint } from './oauth.js';
import { NO_ACTION, ROUTES } from './routes.js';
import { AccessDenied, BadRequest, ParameterMissing, RecordInvalid, RecordNotFound, ServerError } from './rails.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const page = (name: string) => readFileSync(path.join(here, '..', '..', 'public', name), 'utf8');

/** ActiveSupport JSON encoding: & < > and the line separators are written as \uXXXX. */
export function railsJson(v: unknown): string {
  return JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

function sendJson(res: Response, status: number, body: unknown) {
  answeredBy(res, 'rendered');
  res.status(status).type('application/json; charset=utf-8').send(railsJson(body));
}

/** ActionDispatch::PublicExceptions: the public/<status>.html page, or `{status, error}` when the client accepts JSON. */
function publicError(req: Request, res: Response, status: number, text: string) {
  answeredBy(res, 'exception');
  if (/json/i.test(String(req.headers.accept ?? ''))) {
    res.status(status);
    res.setHeader('Content-Type', 'application/json; charset=UTF-8');
    res.end(railsJson({ status, error: text }));
    return;
  }
  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=UTF-8');
  res.end(page(`${status}.html`));
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.use(railsFrame);
  app.use(express.raw({ type: () => true, limit: '4mb' }));

  app.use(async (req: Request, res: Response) => {
    const url = (req.url.split('?')[0] ?? '/').replace(/\/+$/, '') || '/';
    try {
      const method = req.method.toUpperCase() === 'HEAD' ? 'GET' : req.method.toUpperCase();
      if (url === '/oauth/token' && method === 'POST') {
        return await tokenEndpoint(req, res, buildParams(req));
      }
      const hit = ROUTES.map((r) => ({ r, m: r.pattern.exec(url) })).find((x) => x.m && x.r.methods.includes(method));
      if (!hit || !hit.m) {
        // the web application's routes (a single path segment is a user name there): a 404 with an empty body
        if (/^\/[^/]+$/.test(url)) {
          // UsersController#show: the before_action sets the user_id cookie, then `head :not_found` for JSON
          answeredBy(res, 'head');
          userIdCookie(res);
          res.status(404);
          if (/json/i.test(String(req.headers.accept ?? ''))) res.setHeader('Content-Type', 'application/json');
          return void res.end();
        }
        // any other path outside /api: the web app's last route, `match "*path", to: "home#error_404"`, whose
        // `render_optional_error_file` answers a JSON client with `render body: nil` (404, empty, text/plain); the HTML
        // error page for a browser is not ported. Rule headers.07.
        if (!url.startsWith('/api/') && /json/i.test(String(req.headers.accept ?? ''))) {
          answeredBy(res, 'rendered');
          res.status(404);
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          return void res.end();
        }
        return publicError(req, res, 404, 'Not Found');
      }
      if (hit.r.handler === NO_ACTION) return publicError(req, res, 404, 'Not Found');
      const ctx = new Ctx(req, res, () => {
        const params = buildParams(req);
        hit.r.keys.forEach((k, i) => {
          params[k] = decodeURIComponent(hit.m![i + 1]);
        });
        return params;
      });
      // ApplicationController's before_action (Current.user = current_user) looks the token up first
      await ctx.doorkeeperToken();
      const out = await hit.r.handler(ctx);
      sendJson(res, out.status ?? 200, out.body);
    } catch (e) {
      if (e instanceof Unauthorized) {
        // Doorkeeper's `head :unauthorized` with Doorkeeper::OAuth::ErrorResponse#headers
        answeredBy(res, 'head');
        res.setHeader('Cache-Control', 'no-store');
        res.status(401).set('WWW-Authenticate', `Bearer realm="Homeland", error="invalid_token", error_description="${e.message}"`);
        res.setHeader('Content-Type', 'text/html');
        res.end();
      } else if (e instanceof ParameterMissing) sendJson(res, 400, { error: 'ParameterInvalid', message: e.message });
      else if (e instanceof RecordInvalid) sendJson(res, 400, { error: 'RecordInvalid', message: e.message });
      else if (e instanceof AccessDenied) sendJson(res, 403, { error: 'AccessDenied', message: e.message || 'Api::V3::ApplicationController::AccessDenied' });
      else if (e instanceof RecordNotFound) sendJson(res, 404, { error: 'ResourceNotFound' });
      else if (e instanceof BadRequest) publicError(req, res, 400, 'Bad Request');
      else {
        if (!(e instanceof ServerError)) console.error(e);
        publicError(req, res, 500, 'Internal Server Error');
      }
    }
  });
  return app;
}
