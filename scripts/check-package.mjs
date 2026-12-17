import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// Asserts what the npm tarball holds: templates, schemas and the pack index in; experimental packs out; no install scripts.
const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' });
const files = JSON.parse(out)[0].files.map((f) => f.path);
const index = JSON.parse(fs.readFileSync('dist/packs/index.json', 'utf8'));
const shipped = new Set(index.packs.filter((p) => p.shipped).map((p) => p.id));
const problems = [];
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
for (const hook of ['preinstall', 'install', 'postinstall'])
  if (pkg.scripts?.[hook]) problems.push(`install script in package.json: ${hook} (the package must not run code on install)`);
for (const must of [
  'templates/pack/common/poster.json.tpl',
  'templates/profile/common/README.md.tpl',
  'dist/src/core/schema/pack.v0.json',
  'dist/src/core/schema/proof-report.v0.json',
  'dist/packs/index.json',
  'templates/agents/core.md',
  'stacks/express/DISCOVER.md',
  'harness/phases.yaml',
  'harness/modes/api.md',
  'dist/src/core/schema/plan.v0.json',
  'llms-full.txt',
  'dist/src/cli.js',
])
  if (!files.includes(must)) problems.push(`missing from package: ${must}`);
for (const f of files) {
  if (f.startsWith('packs/')) problems.push(`source pack folder in package: ${f}`);
  const m = /^dist\/packs\/([^/]+)\//.exec(f);
  if (m && m[1] !== 'index.json' && !shipped.has(m[1])) problems.push(`experimental pack shipped: ${f}`);
  if (/^dist\/packs\/[^/]+\/examples\//.test(f)) problems.push(`pack example in package (sample ports may be copyleft, card contrib.pack.07): ${f}`);
}
for (const id of shipped)
  if (!files.some((f) => f.startsWith(`dist/packs/${id}/`))) problems.push(`shipped pack missing: ${id}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`package ok: ${files.length} files, ${shipped.size} pack(s) shipped, ${index.packs.length} in the index`);
