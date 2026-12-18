import { AsyncLocalStorage } from 'node:async_hooks';
import { NextResponse } from 'next/server';

// Helpers for route handlers (app/api/**/route.ts) that keep the answers the Pages Router API routes gave.
// Pack rules: api.04 (one export per method, every other method answers the old 405), api.05 (req.query),
// api.06 (the body parser), api.07 (the catch-all error answer).

export type RouteParams = Record<string, string | string[] | undefined>;
export type RouteContext = { params: Promise<RouteParams> };
export type Handler = (req: Request, ctx: RouteContext) => Promise<Response>;

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'] as const;
type Method = (typeof METHODS)[number];

// `req.query` of a Pages Router API route: the search parameters, then the dynamic segments on top
// (a segment wins over a search parameter of the same name). A repeated search parameter is an array.
export const queryOf = async (
  req: Request,
  ctx?: RouteContext
): Promise<RouteParams> => {
  const query: RouteParams = {};
  const search = new URL(req.url).searchParams;

  for (const key of Array.from(new Set(search.keys()))) {
    const all = search.getAll(key);
    query[key] = all.length > 1 ? all : all[0];
  }

  const params = ctx ? await ctx.params : {};

  return { ...query, ...params };
};

// The error Next.js' body parser answered with in a Pages Router API route.
export class BodyParseError extends Error {}

// `req.body` of a Pages Router API route (default body parser): JSON for `application/json`, an object for
// `application/x-www-form-urlencoded`, the text otherwise; an empty JSON body is `{}`, a broken one a 400 "Invalid JSON".
export const bodyOf = async (req: Request): Promise<any> => {
  const type = (req.headers.get('content-type') || '').split(';')[0].trim();
  const text = await req.text();

  if (type === 'application/json' || type === 'application/ld+json') {
    if (text.length === 0) {
      return {};
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new BodyParseError('Invalid JSON');
    }
  }

  if (type === 'application/x-www-form-urlencoded') {
    const out: Record<string, string | string[]> = {};
    const form = new URLSearchParams(text);

    for (const key of Array.from(new Set(form.keys()))) {
      const all = form.getAll(key);
      out[key] = all.length > 1 ? all : all[0];
    }

    return out;
  }

  return text;
};

// Next.js answered `400 Invalid JSON` (status text and body) with no Content-Type; a string body would get
// `text/plain`, bytes get none.
const bodyParseAnswer = (e: BodyParseError) =>
  new Response(new TextEncoder().encode(e.message), {
    status: 400,
    statusText: e.message,
  });

// The catch block every API route of the original has: `{ error: { message } }` with the error's status or 500.
export const errorAnswer = (error: any) => {
  if (error instanceof BodyParseError) {
    return bodyParseAnswer(error);
  }

  const message = error.message || 'Something went wrong';
  const status = error.status || 500;

  return NextResponse.json({ error: { message } }, { status });
};

// The `default:` branch of the original's method switch.
export const methodNotAllowed = (allow: string, method: string) =>
  NextResponse.json(
    { error: { message: `Method ${method} Not Allowed` } },
    {
      status: 405,
      headers: { Allow: allow, 'Content-Type': 'application/json; charset=utf-8' },
    }
  );

// Set-Cookie headers that code deep in a handler wrote on `res` in the Pages Router (NextAuth's getServerSession refreshes the
// session cookie on every call, lib/session.ts). A route handler has no `res`: they are collected per request here and
// added, as written, to the Response the handler returns (pack rule auth.02).
const responseCookies = new AsyncLocalStorage<string[]>();

export const addResponseCookies = (cookies: string[]) => {
  responseCookies.getStore()?.push(...cookies);
};

const withResponseCookies = async (run: () => Promise<Response>) => {
  const cookies: string[] = [];
  const response = await responseCookies.run(cookies, run);

  for (const cookie of cookies) {
    response.headers.append('Set-Cookie', cookie);
  }

  return withJsonCharset(response);
};

// `res.json()` in a Pages Router API route sent `Content-Type: application/json; charset=utf-8`; `NextResponse.json()` sends
// `application/json` without the parameter. Every JSON answer of a route handler gets the original's header (pack rule api.11).
export const withJsonCharset = (response: Response) => {
  if (response.headers.get('content-type') === 'application/json') {
    response.headers.set('Content-Type', 'application/json; charset=utf-8');
  }

  return response;
};

// What a Pages Router handler read from `req`: the parsed body and the merged query.
export type Input = { query: RouteParams; body: any };
export type MethodHandler = (req: Request, input: Input, ctx: RouteContext) => Promise<Response>;

// One handler per method of the original's switch; every other method (HEAD and OPTIONS included, which the App Router
// would otherwise answer itself) gets the original's 405. Like Next.js' API resolver, the body is parsed before the method is
// looked at, so a broken JSON body is a 400 for any method. `wrap` turns a thrown error into the original's catch answer.
export const methods = (
  allow: string,
  handlers: Partial<Record<Method, MethodHandler>>,
  wrap: (error: any) => Response = errorAnswer
): Record<Method, Handler> => {
  const out = {} as Record<Method, Handler>;

  for (const method of METHODS) {
    const handler = handlers[method];

    out[method] = async (req, ctx) => {
      let input: Input;

      try {
        input = { body: await bodyOf(req), query: await queryOf(req, ctx) };
      } catch (error: any) {
        if (error instanceof BodyParseError) {
          return bodyParseAnswer(error);
        }

        throw error;
      }

      if (!handler) {
        return methodNotAllowed(allow, req.method);
      }

      return await withResponseCookies(async () => {
        try {
          return await handler(req, input, ctx);
        } catch (error: any) {
          return wrap(error);
        }
      });
    };
  }

  return out;
};

// A route whose original handler had no method switch: every method runs the same handler (after the body parser).
export const anyMethod = (
  handler: MethodHandler,
  wrap?: (error: any) => Response
): Record<Method, Handler> => {
  const all = {} as Partial<Record<Method, MethodHandler>>;

  for (const method of METHODS) {
    all[method] = handler;
  }

  return methods('', all, wrap);
};
