import 'reflect-metadata';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { raw } from 'express';
import type { Request, Response } from 'express';
import { AppModule } from './app.module';
import { Db } from './db';
import { HttpFail, bootError } from './http';
import { sendFail } from './render';
import { JwtService, jwtFilter, securityGate } from './security';

// Every route the original serves, for the 405 (method not allowed) answer.
const ROUTES: [string, RegExp][] = [
  ['POST', /^\/users$/],
  ['POST', /^\/users\/login$/],
  ['GET', /^\/user$/],
  ['PUT', /^\/user$/],
  ['POST', /^\/articles$/],
  ['GET', /^\/articles$/],
  ['GET', /^\/articles\/feed$/],
  ['GET', /^\/articles\/[^/]+$/],
  ['PUT', /^\/articles\/[^/]+$/],
  ['DELETE', /^\/articles\/[^/]+$/],
  ['POST', /^\/articles\/[^/]+\/favorite$/],
  ['DELETE', /^\/articles\/[^/]+\/favorite$/],
  ['POST', /^\/articles\/[^/]+\/comments$/],
  ['GET', /^\/articles\/[^/]+\/comments$/],
  ['DELETE', /^\/articles\/[^/]+\/comments\/[^/]+$/],
  ['GET', /^\/profiles\/[^/]+$/],
  ['POST', /^\/profiles\/[^/]+\/follow$/],
  ['DELETE', /^\/profiles\/[^/]+\/follow$/],
  ['GET', /^\/tags$/],
];

/** Maps everything that escapes a handler to what the original answers. */
@Catch()
class SpringErrorFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    if (e instanceof HttpFail) return sendFail(req, res, e);
    if (e instanceof HttpException && e.getStatus() === 404) {
      const path = req.path.length > 1 && req.path.endsWith('/') ? req.path.slice(0, -1) : req.path;
      const allowed = ROUTES.filter(([, re]) => re.test(path)).map(([m]) => m);
      if (allowed.length > 0) return sendFail(req, res, new HttpFail(405, undefined, { allow: allowed.join(',') }));
      return sendFail(req, res, bootError(404));
    }
    if (e instanceof HttpException && e.getStatus() === 400) return sendFail(req, res, new HttpFail(400));
    if (!(e instanceof HttpException)) console.error(e);
    sendFail(req, res, bootError(500));
  }
}

async function main(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: ['error', 'warn'] });
  app.set('case sensitive routing', true);
  app.set('etag', false);
  app.disable('x-powered-by');
  const server = app.getHttpAdapter().getInstance();
  // Spring writes `application/json` without a charset
  server.use((_req: Request, res: Response, next: () => void) => {
    res.json = (body: unknown): Response => {
      const buf = Buffer.from(JSON.stringify(body));
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Length', String(buf.length));
      res.end(buf);
      return res;
    };
    next();
  });
  server.use(raw({ type: () => true, limit: '100mb' }));
  server.use(jwtFilter(app.get(Db), app.get(JwtService)));
  server.use(securityGate());
  app.useGlobalFilters(new SpringErrorFilter());
  await app.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
}

void main();
