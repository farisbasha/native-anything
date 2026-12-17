import { z } from 'zod';

// zod 4 changed the default error wording; the original app runs zod 3 and clients see its text, so the ports pin it.
// Messages written in the schemas below win over this map; it only covers the defaults the original shows
// ("Required", "Expected object, received null").
const parsedType = (v: unknown): string =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : v instanceof Date ? 'date' : typeof v === 'object' ? 'object' : typeof v;
z.config({
  customError: (iss) => {
    if (iss.code !== 'invalid_type') return undefined;
    if (iss.input === undefined) return 'Required';
    return `Expected ${iss.expected}, received ${parsedType(iss.input)}`;
  },
});

// Verbatim from src/validation/schema.ts of the Next.js app, including the quirk that an article update requires `slug`.
export const userRegisterSchema = z.object({
  username: z.string().max(20, 'Username is too long'),
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password is too short'),
});

export const articleInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title is too long'),
  description: z.string().optional(),
  body: z.string().min(1, 'Body is required').max(65535, 'Body is too long'),
  tagList: z.array(z.string().trim().max(100, 'Tag is too long')).optional(),
});

export const articleUpdateSchema = articleInputSchema.merge(
  z.object({ slug: z.string({ error: 'Slug is required' }) }),
);

export const commentSchema = z.object({
  comment: z.string().min(1, 'Body is required').max(65535, 'Body is too long'),
});
