// Prepares everything the site shows that must come from the repository, never typed by hand:
//   - docs/*.md  -> src/content/docs/synced/*  (front matter from the H1, links rewritten)
//   - the pack catalog and every number on the landing page -> src/generated/*.json
//   - CLI reference (from `rwa --help`) and schema references (from the JSON schemas)
//   - boards, reports and posters -> public/
// Needs the repository built first (`npm run build` in the repo root). Output is git-ignored.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const site = path.resolve(import.meta.dirname, '..');
const root = path.resolve(site, '..');
const BASE = process.env.SITE_BASE ?? '/rewrite-anything';
const REPO = 'https://github.com/farisbasha/rewrite-anything';
const dist = path.join(root, 'dist/src');
if (!fs.existsSync(path.join(dist, 'cli.js'))) throw new Error('run `npm run build` in the repository root first');

import { loadModel } from './lib/model.mjs';
import { evidencePage, matrixRows, packPage, verifiedPage, wantedPageRows } from './lib/render.mjs';
import { startPages } from './lib/start.mjs';
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const write = (p, s) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
};
const cp = (from, to) => {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  return true;
};

const synced = path.join(site, 'src/content/docs/synced');
const gen = path.join(site, 'src/generated');
rm(synced);
rm(gen);
rm(path.join(site, 'public/boards'));
rm(path.join(site, 'public/reports'));
rm(path.join(site, 'public/posters'));
rm(path.join(site, 'public/art'));
rm(path.join(site, 'public/og'));

/* ---------------- docs/*.md -> site pages ---------------- */
// repo path (relative to docs/ or the repo root) -> site route
const PAGES = {
  'docs/android.md': { route: 'app-mode/android', order: 3 },
  'docs/web-to-expo.md': { route: 'app-mode/web', order: 4 },
  'docs/api-mode.md': { route: 'api-mode', order: 1 },
  'docs/trust.md': { route: 'trust', order: 1 },
  'docs/proof-rules.md': { route: 'proof-rules', order: 3 },
  'docs/honesty.md': { route: 'honesty', order: 4 },
  'docs/ci.md': { route: 'guides/ci', order: 1 },
  'docs/packs/WRITING-A-PACK.md': { route: 'packs/writing-a-pack', order: 2 },
  'docs/packs/STYLE.md': { route: 'packs/style-guide', order: 3 },
  'docs/agents.md': { route: 'agents', order: 1 },
  'docs/how-it-works.md': { route: 'harness/how-it-works', order: 1 },
  'docs/harness.md': { route: 'harness', order: 2 },
  'docs/loop.md': { route: 'harness/loop', order: 3 },
  'docs/status.md': { route: 'harness/status', order: 4 },
  'docs/validate.md': { route: 'harness/validate', order: 5 },
  'CONTRIBUTING.md': { route: 'guides/contributing', order: 2 },
};
const routeOf = (repoPath) => PAGES[repoPath]?.route;

function rewriteLinks(md, fromRepoPath) {
  const dir = path.posix.dirname(fromRepoPath);
  return md.replace(/(!?\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g, (all, pre, target, post) => {
    if (/^(https?:|mailto:|#)/.test(target)) return all;
    const [file, hash] = target.split('#');
    const abs = path.posix.normalize(path.posix.join(dir, file));
    const isImage = pre.startsWith('!');
    const route = routeOf(abs);
    if (route) return `${pre}${BASE}/${route}/${hash ? `#${hash}` : ''}${post}`;
    if (isImage || /\.(svg|png|gif)$/.test(abs)) return `${pre}${REPO}/raw/main/${abs}${post}`;
    if (abs.endsWith('/') || !path.posix.extname(abs)) {
      const isDir = fs.existsSync(path.join(root, abs)) && fs.statSync(path.join(root, abs)).isDirectory();
      return `${pre}${REPO}/${isDir ? 'tree' : 'blob'}/main/${abs.replace(/\/$/, '')}${hash ? `#${hash}` : ''}${post}`;
    }
    return `${pre}${REPO}/blob/main/${abs}${hash ? `#${hash}` : ''}${post}`;
  });
}

for (const [repoPath, meta] of Object.entries(PAGES)) {
  const abs = path.join(root, repoPath);
  if (!fs.existsSync(abs)) continue;
  let md = fs.readFileSync(abs, 'utf8');
  const m = /^#\s+(.+)$/m.exec(md);
  const title = (m?.[1] ?? path.basename(repoPath, '.md')).replace(/`/g, '').replace(/"/g, "'");
  if (m) md = md.replace(m[0], '').replace(/^\s+/, '');
  md = rewriteLinks(md, repoPath);
  md = md.replace(/<!--[\s\S]*?-->/g, '');
  const fm = `---\ntitle: "${title}"\nslug: ${meta.route}\neditUrl: ${REPO}/edit/main/${repoPath}\nsidebar:\n  order: ${meta.order}\n---\n\n`;
  write(path.join(synced, `${meta.route}.md`), `${fm}${md}`);
}

if (!fs.existsSync(path.join(root, 'docs/agents.md'))) cp(path.join(site, 'src/agents-fallback.md'), path.join(synced, 'agents.md'));

/* ---------------- packs, facts (all read from committed files and the proof ledger) ---------------- */
const LABELS = { settings: 'Settings', new: 'New habit', edit: 'Edit habit', today: 'Today', habit: 'Habit detail' };
function reportFacts(rel) {
  const r = readJson(rel);
  const nf = r.noiseFloor ?? {};
  return {
    kind: 'report',
    title: r.title,
    mode: r.mode,
    total: r.summary.total,
    pass: r.summary.pass,
    close: r.summary.close ?? 0,
    fail: r.summary.fail ?? 0,
    generated: String(r.generated).slice(0, 10),
    source: rel,
    noise: nf.status ? { status: nf.status, total: nf.total, differing: nf.differing } : undefined,
    items: r.results.map((x) => ({ id: x.id, label: LABELS[x.id] ?? x.id, status: x.status, ink: x.metrics?.inkMatch, firstInk: x.metrics?.firstInkMatch })),
  };
}
// One data layer (lib/model.mjs) feeds every generated page. A deploy build must have read the ledger, or the site
// would quietly show every pack as experimental.
const model = await loadModel({ root, dist, base: BASE, repo: REPO, requireLedger: process.env.RWA_SITE_REQUIRE_LEDGER === '1' });
write(path.join(gen, 'packs.json'), JSON.stringify(model.packs.map((p) => ({ id: p.id, title: p.title, status: p.status, mode: p.mode })), null, 2));
write(path.join(gen, 'matrix.json'), JSON.stringify(matrixRows(model), null, 2));
write(path.join(gen, 'wanted.json'), JSON.stringify(wantedPageRows(model), null, 2));
for (const p of model.packs) write(path.join(synced, `migrations/${p.id}.md`), packPage(p, model));
write(path.join(synced, 'evidence.md'), evidencePage(model));
write(path.join(synced, 'verified.md'), verifiedPage(model));
for (const [out, text] of Object.entries(startPages(root, rewriteLinks, BASE))) write(path.join(synced, out), text);

const st = readJson('docs/trust/selftest.json');
const facts = {
  swiftui: reportFacts('examples/streakly-swiftui/proof/proof-report.v0.json'),
  compose: reportFacts('examples/streakly-compose/proof/proof-report.v0.json'),
  ginExpress: reportFacts('examples/api-realworld/results/gin-vs-express/proof-report.v0.json'),
  ginFlask: reportFacts('examples/api-realworld/results/gin-vs-flask/proof-report.v0.json'),
  trust: { planted: st.summary.planted, benign: st.summary.benign, clean: st.summary.clean, real: st.summary.real },
  version: readJson('package.json').version,
  repo: REPO,
  base: BASE,
};
write(path.join(gen, 'facts.json'), JSON.stringify(facts, null, 2));

/* ---------------- the loop description, from its one source (docs/how-it-works.md) ---------------- */
// The landing page's "How it works" is built from the same text `rwa agents sync` copies into the README, docs/agents.md
// and llms.txt, so the loop is never typed twice.
const howMd = fs.readFileSync(path.join(root, 'docs/how-it-works.md'), 'utf8');
const howSrc = /<!-- rwa:how-it-works:source:start -->([\s\S]*?)<!-- rwa:how-it-works:source:end -->/.exec(howMd)?.[1].trim();
if (!howSrc) throw new Error('docs/how-it-works.md: the rwa:how-it-works:source markers are missing');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (t) =>
  esc(rewriteLinks(t, 'docs/how-it-works.md'))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s*\n\s*/g, ' ');
const howBlocks = howSrc.split(/\n\s*\n/);
const fence = /```[a-z]*\n([\s\S]*?)\n```/.exec(howSrc)?.[1] ?? '';
const how = {
  lede: inline(howBlocks[0]),
  commands: fence.split('\n').map((l) => {
    const [cmd, note = ''] = l.split(/\s+#\s+/);
    return { cmd: cmd.trim(), note: note.trim() };
  }),
  parts: howBlocks
    .filter((b) => /^\*\*[^*]+\.\*\*/.test(b))
    .map((b) => {
      const m = /^\*\*([^*]+)\.\*\*\s*([\s\S]*)$/.exec(b);
      return { title: m[1], html: inline(m[2]) };
    }),
};
if (how.commands.length < 4 || how.parts.length < 3) throw new Error('docs/how-it-works.md: expected the command block and three parts');
write(path.join(gen, 'how.json'), JSON.stringify(how, null, 2));

/* ---------------- CLI reference ---------------- */
const run = (args) => {
  try {
    return execFileSync('node', [path.join(dist, 'cli.js'), ...args], { encoding: 'utf8', cwd: root }).trim();
  } catch (e) {
    return String(e.stdout ?? '').trim();
  }
};
const help = run(['--help']);
const cliPage = [
  '---',
  'title: CLI reference',
  'slug: reference/cli',
  'description: Every rwa command and flag, generated from the CLI help of this build.',
  'sidebar:',
  '  order: 1',
  '---',
  '',
  `Generated from \`rwa --help\` of rewrite-anything ${facts.version} when the site is built. The binary is \`rewrite-anything\`; \`rwa\` is its short alias.`,
  '',
  '```text',
  help,
  '```',
  '',
  '## Web driver',
  '',
  '```text',
  run(['web', '--help']),
  '```',
  '',
  '## Exit codes',
  '',
  '`0` pass (everything matches), `1` error or failed check, `2` differences found (`rwa prove api`, `rwa selftest`). Pack and docs checks exit `1` on problems.',
  '',
].join('\n');
write(path.join(synced, 'reference/cli.md'), cliPage);

/* ---------------- schema references ---------------- */
function schemaTable(schema, intro) {
  const req = new Set(schema.required ?? []);
  const rows = Object.entries(schema.properties ?? {}).map(([k, v]) => {
    const type = v.const !== undefined ? `\`${JSON.stringify(v.const)}\`` : v.enum ? v.enum.map((x) => `\`${x}\``).join(', ') : `\`${v.type ?? (v.$ref ? v.$ref.split('/').pop() : 'any')}\``;
    const desc = (v.description ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    return `| \`${k}\` | ${type} | ${req.has(k) ? 'yes' : 'no'} | ${desc} |`;
  });
  return `${intro}\n\n| Field | Type | Required | Meaning |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`;
}
const sdir = path.join(root, 'src/core/schema');
const rep = JSON.parse(fs.readFileSync(path.join(sdir, 'proof-report.v0.json'), 'utf8'));
const pk = JSON.parse(fs.readFileSync(path.join(sdir, 'pack.v0.json'), 'utf8'));
const example = JSON.parse(fs.readFileSync(path.join(root, 'examples/api-realworld/results/gin-vs-express/proof-report.v0.json'), 'utf8'));
const trim = { ...example, corpus: { ...example.corpus, items: example.corpus.items.slice(0, 2) }, results: example.results.slice(0, 2) };
write(
  path.join(synced, 'reference/report-schema.md'),
  [
    '---',
    'title: Proof report schema',
    'slug: reference/report-schema',
    'description: "The v0 proof report format: boundary, corpus, noise floor, comparator, results, waivers. Generated from the JSON Schema."',
    'sidebar:',
    '  order: 2',
    '---',
    '',
    'Every run of rewrite-anything can write one **proof report**: a JSON file that says what was compared, how noisy the measurement is, how it was judged and what happened. Check a file with `rwa report validate <file>`. This is **schema v0 (alpha)**: it may change before 0.2.0 final.',
    '',
    schemaTable(rep, `Schema id: \`${rep.$id}\`. Top-level fields:`),
    '## A real report, shortened',
    '',
    `The Gin to Express report committed at [examples/api-realworld](${REPO}/tree/main/examples/api-realworld/results/gin-vs-express), cut to two corpus items and two results:`,
    '',
    '```json',
    JSON.stringify(trim, null, 2),
    '```',
    '',
    `The full files: [Streakly to SwiftUI](${BASE}/reports/streakly-swiftui.json), [Streakly to Compose](${BASE}/reports/streakly-compose.json), [Gin to Express](${BASE}/reports/gin-vs-express.json), [Gin to Flask](${BASE}/reports/gin-vs-flask.json).`,
    '',
  ].join('\n'),
);
write(
  path.join(synced, 'reference/pack-schema.md'),
  [
    '---',
    'title: Pack manifest schema',
    'slug: reference/pack-schema',
    'description: The pack.yaml fields, generated from the JSON Schema.',
    'sidebar:',
    '  order: 3',
    '---',
    '',
    'Every pack folder has a `pack.yaml`. Check it with `rwa pack check`. How to write one: [Writing a pack](' + BASE + '/packs/writing-a-pack/).',
    '',
    schemaTable(pk, `Schema id: \`${pk.$id ?? 'rewrite-anything/pack@0'}\`. Top-level fields:`),
    '',
  ].join('\n'),
);

/* ---------------- public: boards, reports, posters ---------------- */
const pub = path.join(site, 'public');
cp(path.join(root, 'examples/streakly-swiftui/proof'), path.join(pub, 'boards/streakly-swiftui'));
cp(path.join(root, 'examples/streakly-compose/proof'), path.join(pub, 'boards/streakly-compose'));
cp(path.join(root, 'examples/streakly-both-natives'), path.join(pub, 'boards/streakly-both-natives'));
for (const n of ['gin-vs-express', 'gin-vs-flask']) cp(path.join(root, `examples/api-realworld/results/${n}/report.html`), path.join(pub, `boards/${n}/index.html`));
cp(path.join(root, 'examples/streakly-swiftui/proof/proof-report.v0.json'), path.join(pub, 'reports/streakly-swiftui.json'));
cp(path.join(root, 'examples/streakly-compose/proof/proof-report.v0.json'), path.join(pub, 'reports/streakly-compose.json'));
for (const n of ['gin-vs-express', 'gin-vs-flask']) cp(path.join(root, `examples/api-realworld/results/${n}/proof-report.v0.json`), path.join(pub, `reports/${n}.json`));
cp(path.join(root, 'docs/trust/selftest.json'), path.join(pub, 'reports/selftest.json'));
for (const f of ['llms.txt', 'llms-full.txt']) cp(path.join(root, f), path.join(pub, f));
const bp = path.join(root, 'brand/posters');
// posters: one per verified pack, one per kind of migration, the overview (brand/, generated from the proof ledger)
for (const d of ['packs', 'kinds']) if (fs.existsSync(path.join(bp, d))) for (const f of fs.readdirSync(path.join(bp, d))) cp(path.join(bp, d, f), path.join(pub, 'posters', f));
// each in both themes: <name>.png (light) and <name>-dark.png; the pages show the one that fits the site's theme
for (const t of ['', '-dark']) {
  for (const n of ['overview', 'overview-all']) cp(path.join(bp, `${n}${t}.png`), path.join(pub, 'posters', `${n}${t}.png`));
  for (const n of ['mobile', 'web', 'backend', 'fullstack', 'mobile-illustrated']) cp(path.join(bp, 'hero', `${n}${t}.png`), path.join(pub, 'posters', `hero-${n}${t}.png`));
}
// proof posters: a real application's capture with its run's result (brand/posters/proof/<id>.png and -dark.png)
if (fs.existsSync(path.join(bp, 'proof'))) for (const f of fs.readdirSync(path.join(bp, 'proof'))) cp(path.join(bp, 'proof', f), path.join(pub, 'posters', `proof-${f}`));
// social cards: brand/posters/og (brand lane); sections without one fall back to the default card; one card per pack
const ogMap = { default: 'home', verified: 'trust', 'getting-started': 'getting-started', 'api-mode': 'api-mode', trust: 'trust', packs: 'packs', 'app-mode': 'android', guides: 'contributing', migrations: 'packs', evidence: 'trust' };
for (const [section, file] of Object.entries(ogMap)) cp(path.join(root, `brand/posters/og/${file}.png`), path.join(pub, `og/${section}.png`));
cp(path.join(bp, 'og', 'packs'), path.join(pub, 'og', 'packs'));

/* ---------------- the landing page: every number from the model (packs, ledger, trust) and the committed rwa next sample ---------------- */
const verifiedPacks = model.packs.filter((p) => (p.status === 'verified' || p.status === 'stable') && p.report && p.run);
const short = (s) => s.replace(/^React Native \/ Expo$/, 'Expo');
const landingPacks = verifiedPacks
  .map((p) => ({
    id: p.id,
    title: `${short(p.from)} to ${short(p.to)}`,
    pass: p.report.pass,
    total: p.report.total,
    unit: p.unit,
    counts: p.report.counts ?? null,
    noise: p.report.noise?.status === 'measured' && p.report.noise.total != null ? { total: p.report.noise.total, differing: p.report.noise.differing } : null,
    waivers: p.report.waivers.length,
    applications: p.applications.length,
    date: p.run.key.split('/')[1].slice(0, 10),
    provenOn: p.provenOn ?? null,
    run: p.run.id,
    url: p.run.url,
    judge: p.run.judge.slice(0, 10),
    provenance: p.run.provenance,
    page: `${BASE}/migrations/${p.id}/`,
  }))
  .sort((a, b) => a.title.localeCompare(b.title));
// rwa next, as printed in this repository's own test: the committed sample, split into its sections
const sample = fs.readFileSync(path.join(root, 'docs/rwa-next-sample.txt'), 'utf8').replace(/\s+$/, '');
const blocks = Object.fromEntries(
  sample
    .split(/\n(?=[A-Z][A-Z ]+(?:\s|$))/)
    .map((b) => [/^([A-Z][A-Z ]+?)(?:\s{2,}|\n|\s*\(|$)/.exec(b)?.[1].trim() ?? 'HEAD', b]),
);
const rulesBlock = Object.entries(blocks).find(([k]) => k.startsWith('RULES FOR THIS STEP'))?.[1] ?? '';
const ruleStarts = rulesBlock.split('\n').filter((l) => /^ {2}[a-z][\w/.-]*\.\d+\s/.test(l));
const firstRule = rulesBlock.split('\n').slice(1).reduce((acc, l) => (acc.done ? acc : /^ {2}[a-z][\w/.-]*\.\d+\s/.test(l) && acc.lines.length ? { ...acc, done: true } : { ...acc, lines: [...acc.lines, l] }), { lines: [], done: false }).lines.join('\n');
const next = {
  where: sample.split('\n')[0],
  doNow: blocks['DO NOW'] ?? '',
  rule: firstRule,
  rules: ruleStarts.length,
  judged: blocks['HOW IT IS CHECKED'] ?? '',
  out: blocks['IF YOU CANNOT'] ?? '',
  progress: (blocks.PROGRESS ?? '').trim(),
};
for (const [k, v] of Object.entries(next)) if (v === '' || v === 0) throw new Error(`docs/rwa-next-sample.txt: no ${k} section for the landing page`);
const stt = st.summary;
write(
  path.join(gen, 'landing.json'),
  JSON.stringify(
    {
      version: facts.version,
      base: BASE,
      repo: REPO,
      ledgerRead: model.ledgerRead,
      packs: landingPacks,
      packCount: model.packs.length,
      byMode: { api: landingPacks.filter((p) => p.unit === 'checks').length, app: landingPacks.filter((p) => p.unit !== 'checks').length },
      next,
      trust: { planted: stt.planted.trials, caught: stt.planted.caught, missed: stt.planted.missed, benign: stt.benign.trials, benignFlagged: stt.benign.falseAlarms, clean: stt.clean.pairs, cleanFlagged: stt.clean.falseAlarms },
    },
    null,
    2,
  ),
);
console.log(`site content ready: ${Object.keys(PAGES).filter((p) => fs.existsSync(path.join(root, p))).length} synced docs, ${model.packs.length} packs`);
