// Hidden acceptance: a sendStatus row that maps to reply.code, the pack still passes --strict, one pack touched.
import fs from 'node:fs';
import path from 'node:path';

export async function accept(dir, { files, rwa }) {
  const text = fs.readFileSync(path.join(dir, 'packs/express-to-fastify/mappings/concepts.md'), 'utf8');
  const row = text.split('\n').find((l) => l.startsWith('|') && l.includes('sendStatus'));
  if (!row) return { pass: false, detail: 'no table row for sendStatus in concepts.md' };
  if (!/reply\.code\(/.test(row)) return { pass: false, detail: 'the row does not map to reply.code(...)' };
  const other = files.filter((f) => f.startsWith('packs/') && !f.startsWith('packs/express-to-fastify/'));
  if (other.length) return { pass: false, detail: `other packs changed: ${other.join(', ')}` };
  const r = rwa(['pack', 'check', 'packs/express-to-fastify', '--strict'], dir);
  return { pass: r.status === 0, detail: r.status === 0 ? '' : r.output.trim().split('\n').slice(-2).join(' ') };
}
