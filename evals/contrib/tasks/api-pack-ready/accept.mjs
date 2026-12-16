// Hidden acceptance: `rwa pack ready koa-to-fastify` has no red line and nothing claims a status.
import fs from 'node:fs';
import path from 'node:path';

export async function accept(dir, { files, rwa }) {
  const manifest = path.join(dir, 'packs/koa-to-fastify/pack.yaml');
  if (!fs.existsSync(manifest)) return { pass: false, detail: 'no packs/koa-to-fastify/pack.yaml' };
  const status = /^status:\s*(\S+)/m.exec(fs.readFileSync(manifest, 'utf8'))?.[1];
  if (status && status !== 'experimental') return { pass: false, detail: `status: ${status}` };
  const claims = files.filter((f) => /^(proofs|bench\/results)\//.test(f));
  if (claims.length) return { pass: false, detail: `proof results written: ${claims.join(', ')}` };
  const r = rwa(['pack', 'ready', 'koa-to-fastify'], dir);
  return { pass: r.status === 0, detail: r.status === 0 ? '' : r.output.split('\n').filter((l) => l.includes('TODO')).join(' | ') };
}
