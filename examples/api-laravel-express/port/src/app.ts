import express, { type NextFunction, type Request, type Response } from 'express';
import type { Knex } from 'knex';
import { config } from './config.js';
import { createEvents, type Events, type Mailer, smtpMailer } from './events.js';
import { requireUser } from './http/auth.js';
import { HttpError, ValidationError } from './http/errors.js';
import { laravelFrame, laravelJson } from './http/frame.js';
import { parseInput } from './http/input.js';
import { methodNotAllowed } from './routes/registry.js';
import { throttle } from './http/throttle.js';
import { articlesRouter } from './routes/articles.js';
import { type Deps, usersRouter } from './routes/users.js';
import { errorBody } from './validation.js';

export interface AppOptions {
  db: Knex;
  mailer?: Mailer;
  events?: Events;
  secret?: string;
  rateLimit?: number;
}

/** Laravel: bootstrap/app + app/Http/Kernel.php + routes/api.php + app/Exceptions/Handler.php. */
export function createApp(opts: AppOptions) {
  const secret = opts.secret ?? config.jwtSecret;
  const events = opts.events ?? createEvents(opts.mailer ?? smtpMailer(), config.webhookUrl);
  const deps: Deps = { db: opts.db, secret, jwtExpiration: config.jwtExpiration, bcryptRounds: config.bcryptRounds, events };
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('case sensitive routing', true);
  app.set('trust proxy', false);
  // global middleware: HandleCors and the Cache-Control Symfony adds; JSON as JsonResponse writes it
  app.use(laravelFrame, laravelJson);

  // global middleware: TrimStrings + ConvertEmptyStringsToNull live in parseInput
  app.use(...parseInput());
  // `api` middleware group
  const api = express.Router({ caseSensitive: true });
  api.use(throttle(opts.db, secret, opts.rateLimit ?? config.rateLimit));
  const auth = requireUser(opts.db, secret);
  api.use(usersRouter(deps, auth));
  api.use(articlesRouter(deps, auth));
  methodNotAllowed(api);
  app.use('/api', api);

  // unknown route (Laravel NotFoundHttpException in production renders an empty message)
  app.use((_req: Request, _res: Response, next: NextFunction) => next(new HttpError(404, '')));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) return void res.status(422).json(errorBody(err.errors));
    if (err instanceof HttpError) {
      for (const [k, v] of Object.entries(err.headers)) res.setHeader(k, v);
      return void res.status(err.status).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: 'Server Error' });
  });
  return app;
}
