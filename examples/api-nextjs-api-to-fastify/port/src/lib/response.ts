import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';

// Same envelope as app/api/response.ts in the Next.js app: `{ errors: string[] }`, content type exactly application/json.
export function send(reply: FastifyReply, status: number, body: unknown): void {
  reply.code(status).type('application/json').send(JSON.stringify(body));
}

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
