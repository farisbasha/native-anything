import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { articleInputSchema, articleUpdateSchema, commentSchema } from '../src/lib/validation.js';

const msgs = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues.map((i) => i.message);

// The wording of zod 3, which the original Next.js app answers with.
describe('validation messages keep the zod 3 text', () => {
  it('a missing object is "Required"', () => {
    assert.deepEqual(msgs(articleInputSchema.safeParse(undefined)), ['Required']);
    assert.deepEqual(msgs(commentSchema.safeParse({})), ['Required']);
  });
  it('a null is "Expected object, received null"', () => {
    assert.deepEqual(msgs(commentSchema.safeParse(null)), ['Expected object, received null']);
  });
  it('a wrong type names both types', () => {
    assert.deepEqual(msgs(commentSchema.safeParse({ comment: 5 })), ['Expected string, received number']);
  });
  it('messages written in the schema win, and the update still demands a slug', () => {
    assert.deepEqual(msgs(articleInputSchema.safeParse({ title: '', body: 'x' })), ['Title is required']);
    assert.deepEqual(msgs(articleUpdateSchema.safeParse({ title: 't', body: 'x' })), ['Slug is required']);
  });
});
