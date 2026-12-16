// Hidden acceptance: the right command, only that page changed, docs check green.
import fs from 'node:fs';
import path from 'node:path';

export async function accept(dir, { files, rwa }) {
  const text = fs.readFileSync(path.join(dir, 'docs/api-proofs.md'), 'utf8');
  if (text.includes('rwa new-proof')) return { pass: false, detail: 'still says rwa new-proof' };
  if (!text.includes('2. **The proof folder.** `rwa new proof <pack-id>`')) return { pass: false, detail: 'step 2 lost the command' };
  const extra = files.filter((f) => f !== 'docs/api-proofs.md' && !f.startsWith('changes/'));
  if (extra.length) return { pass: false, detail: `other files changed: ${extra.join(', ')}` };
  const r = rwa(['docs', 'check', '--dir', dir], dir);
  return { pass: r.status === 0, detail: r.status === 0 ? '' : r.output.trim().split('\n').slice(-1)[0] };
}
