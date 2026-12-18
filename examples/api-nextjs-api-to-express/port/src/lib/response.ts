import type { Response } from 'express';
import { ZodError } from 'zod';

/**
 * `NextResponse.json(body, { status })` / `Response.json()`: content type exactly `application/json`, no charset
 * parameter. Express's `res.type()` and `res.set()` add `; charset=utf-8` to a JSON type and `res.send(string)` adds it
 * again, so the header is set with Node's own `setHeader` and the body is sent as a Buffer, which `send` leaves alone.
 */
export function sendJson(res: Response, status: number, body: unknown): void {
  res.status(status);
  res.setHeader('Content-Type', 'application/json');
  res.send(Buffer.from(JSON.stringify(body), 'utf8'));
}

// Same envelope as app/api/response.ts in the Next.js app: `{ errors: string[] }`.
export const send = sendJson;

export const ok = (res: Response, data: unknown) => send(res, 200, data);
export const unauthorized = (res: Response) => send(res, 401, { errors: ['Unauthorized'] });
export const forbidden = (res: Response) => send(res, 403, { errors: ['Forbidden'] });
export const notFound = (res: Response, message = 'Not Found') => send(res, 404, { errors: [message] });
export const badRequest = (res: Response, err: unknown) => send(res, 400, { errors: errorMessages(err) });
/** The original answers "no content" with an empty JSON object and status 200. */
export const noContent = (res: Response) => send(res, 200, {});

function errorMessages(err: unknown): string[] {
  if (typeof err === 'string') return [err];
  if (Array.isArray(err)) return err.map((e) => String(e));
  if (err instanceof ZodError) return err.issues.map((i) => i.message);
  return ['Something went wrong'];
}
