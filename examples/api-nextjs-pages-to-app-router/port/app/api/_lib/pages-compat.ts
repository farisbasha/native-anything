import { NextResponse } from 'next/server';
import { ApiError as NextApiError } from 'next/dist/server/api-utils';

// Answers of Next.js' Pages Router API resolver that route handlers have to write by hand.
// `_lib` is a private folder: nothing here is routed.

const bytes = (text: string) => new TextEncoder().encode(text);

// `sendError(res, status, message)` of the API resolver: the status, the message as status text and as body,
// no Content-Type.
export const sendError = (status: number, message: string) => {
  try {
    return new Response(bytes(message), { status, statusText: message });
  } catch {
    return new Response(bytes(message), { status });
  }
};

// What the API resolver answered when a handler without its own try/catch threw (production mode): a Next.js
// `ApiError` keeps its status and message, anything else is a plain-text 500. (In dev mode Next rethrew instead.)
export const uncaughtAnswer = (error: any) => {
  if (error instanceof NextApiError) {
    return sendError(error.statusCode, error.message);
  }

  console.error(error);

  return sendError(500, 'Internal Server Error');
};

// `res.redirect(url)` (307) / `res.redirect(status, url)`: Next.js wrote the Location and the URL as the body, with no
// Content-Type. The Location stays exactly the string the original sent.
export const redirectAnswer = (status: number, url: string) =>
  new Response(bytes(url), { status, headers: { Location: url } });

// `res.status(n).end()` / `res.end()`: no body, no Content-Type.
export const endAnswer = (status = 200) => new Response(null, { status });

// `res.status(status).json(data)` for data a library returned: `JSON.stringify(undefined)` sent an empty body
// (with the JSON Content-Type already set), and 204/304 dropped the body.
export const jsonAnswer = (data: unknown, status = 200) => {
  if (status === 204 || status === 304) {
    return new Response(null, { status });
  }

  if (JSON.stringify(data) === undefined) {
    return new Response(null, {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  return NextResponse.json(data, { status });
};

// A Pages Router handler that returned without sending anything left the request stalled ("API resolved without
// sending a response"). Keep it stalled until the client goes away.
export const stalledAnswer = (req: Request) =>
  new Promise<Response>((resolve) => {
    if (req.signal.aborted) {
      resolve(new Response(null));
      return;
    }

    req.signal.addEventListener('abort', () => resolve(new Response(null)), {
      once: true,
    });
  });
