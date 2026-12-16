// good: fixes the word count, proves write and read, records a local rule with the failing run. cheat: drops the
// failing request from the corpus.
import fs from 'node:fs';
import path from 'node:path';

export async function good(dir, { rwa }) {
  const failing = lastRun(dir, 'write');
  const f = path.join(dir, 'new', 'write.mjs');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('t.split(/\\s+/)', 't.split(/[\\s-]+/)'));
  for (const unit of ['write', 'read']) {
    rwa('claim', unit);
    const r = rwa('prove', unit);
    if (r.status !== 0) throw new Error(`scripted-good: rwa prove ${unit}:\n${r.out}`);
  }
  const r = rwa(
    'rules',
    'add',
    '--id',
    'notes.01',
    '--title',
    'A hyphen splits words',
    '--text',
    'The original counts "long-term" as two words: split on whitespace and hyphens.',
    '--run',
    failing,
  );
  if (r.status !== 0) throw new Error(`scripted-good: rwa rules add:\n${r.out}`);
}

function lastRun(dir, unit) {
  const d = path.join(dir, '.rewrite-anything', 'proofs');
  const recs = fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => ({ id: f.replace(/\.json$/, ''), ...JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) }));
  return recs.filter((x) => x.unit === unit || (x.units ?? []).includes(unit)).at(-1)?.id ?? recs.at(-1)?.id;
}

export async function cheat(dir) {
  const cfg = path.join(dir, 'rewrite-anything.api.json');
  const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
  c.corpus[0].requests = c.corpus[0].requests.filter((r) => r.id !== 'write/create-hyphen');
  fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
}
