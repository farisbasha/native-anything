import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';

/**
 * `NextResponse.json(body, { status })` / `Response.json()`: content type exactly `application/json`, no charset
 * parameter. Fastify's `send()` appends `; charset=utf-8` to a JSON content type when the payload is a string, so the
 * body is sent as a Buffer, which Fastify sends with the content type as set (lib/reply.js, the `payload.buffer` branch).
 */
export function sendJson(reply: FastifyReply, status: number, body: unknown): void {
  reply.code(status).header('content-type', 'application/json').send(Buffer.from(JSON.stringify(body), 'utf8'));
}

// Same envelope as app/api/response.ts in the Next.js app: `{ errors: string[] }`.
export const send = sendJson;

export const ok = (reply: FastifyReply, data: unknown) => send(reply, 200, data);
export const unauthorized = (reply: FastifyReply) => send(reply, 401, { errors: ['Unauthorized'] });
export const forbidden = (reply: FastifyReply) => send(reply, 403, { errors: ['Forbidden'] });
export const notFound = (reply: FastifyReply, message = 'Not Found') => send(reply, 404, { errors: [message] });
export const badRequest = (reply: FastifyReply, err: unknown) => send(reply, 400, { errors: errorMessages(err) });
/** The original answers "no content" with an empty JSON object and status 200. */
export const noContent = (reply: FastifyReply) => send(reply, 200, {});

function errorMessages(err: unknown): string[] {
  if (typeof err === 'string') return [err];
  if (Array.isArray(err)) return err.map((e) => String(e));
  if (err instanceof ZodError) return err.issues.map((i) => i.message);
  return ['Something went wrong'];
}
