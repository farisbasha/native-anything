import type { Context } from 'hono';
import { ZodError } from 'zod';

// Same envelope as app/api/response.ts in the Next.js app: `{ errors: string[] }`.
// Hono's c.json() is the closest thing to NextResponse.json(): both build a Web Response.
export const ok = (c: Context, data: unknown) => c.json(data as never, 200);
export const unauthorized = (c: Context) => c.json({ errors: ['Unauthorized'] }, 401);
export const forbidden = (c: Context) => c.json({ errors: ['Forbidden'] }, 403);
export const notFound = (c: Context, message = 'Not Found') => c.json({ errors: [message] }, 404);
export const badRequest = (c: Context, err: unknown) => c.json({ errors: errorMessages(err) }, 400);
/** The original answers "no content" with an empty JSON object and status 200. */
export const noContent = (c: Context) => c.json({}, 200);

function errorMessages(err: unknown): string[] {
  if (typeof err === 'string') return [err];
  if (Array.isArray(err)) return err.map((e) => String(e));
  if (err instanceof ZodError) return err.issues.map((i) => i.message);
  return ['Something went wrong'];
}
