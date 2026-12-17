#!/usr/bin/env node
// Launch-readiness audit: machine-checkable version of PLAN section 6 (launch-ready bar) and the community review's
// must-haves. Every row is pass, fail or manual (a person has to decide or do it, "owner" rows only the owner can do).
//
//   node scripts/readiness.mjs                 table to stdout (offline checks only)
//   node scripts/readiness.mjs --online        also GitHub settings and issue counts through `gh`
//   node scripts/readiness.mjs --write         regenerate docs/readiness.md (offline checks only, so it is reproducible)
//   node scripts/readiness.mjs --json          machine-readable
//   node scripts/readiness.mjs --strict        exit 1 when any row fails (default: exit 0, informational)
//   node scripts/readiness.mjs --selftest-outcome success|failure   the judge self-test already ran in this CI job (same command):
//                                              use its result instead of running it a second time (90 s)
//
// Extending: add a function returning rows to `OFFLINE` or `ONLINE`; a row is { id, area, title, status, detail, owner? }.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { scanOldName } from './old-name-scan.mjs';

const REPO = 'farisbasha/rewrite-anything';
const defaultRoot = path.resolve(import.meta.dirname, '..');

const row = (id, area, title, status, detail = '', owner = false) => ({ id, area, title, status, detail, owner });
const exists = (root, p) => fs.existsSync(path.join(root, p));
const read = (root, p) => (exists(root, p) ? fs.readFileSync(path.join(root, p), 'utf8') : '');
const sh = (root, cmd, args, opts = {}) =>
  spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 120000, ...opts });

function walk(dir, filter, out = [], depth = 6) {
  if (depth < 0 || !fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, out, depth - 1);
    else if (filter(p)) out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------- number claims

/** Paragraphs of a Markdown file that state a number about a measurement: "5/5", "5 of 5", "97.5%". */
export function numberClaims(md) {
  const noGenerated = md.replace(/<!--\s*[\w:-]+:start\s*-->[\s\S]*?<!--\s*[\w:-]+:end\s*-->/g, '');
  const noStyle = noGenerated.replace(/<(style|script)[\s\S]*?<\/\1>/g, '');
  const noFences = noStyle.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '');
  const out = [];
  for (const para of noFences.split(/\n\s*\n/)) {
    const text = para.replace(/<[^>]+>/g, ' ').replace(/\]\([^)]*\)/g, ']');
    const nums = new Set();
    if (/\b(at least|at most|no more than|up to|below|under|threshold)\b/i.test(text) && !/\|/.test(text)) continue;
    for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)) nums.add(m[1]);
    for (const m of text.matchAll(/\b(\d+)\s*(?:\/|of)\s*(\d+)\b/g)) {
      nums.add(m[1]);
      nums.add(m[2]);
    }
    if (nums.size) out.push({ para: para.trim(), numbers: [...nums] });
  }
  return out;
}

/** Relative repo paths linked from a paragraph (Markdown links, href, src, srcset); web links into this repo are mapped. */
export function linkedPaths(para, fileDir, root) {
  const targets = [];
  for (const m of para.matchAll(/\]\(([^)\s]+)[^)]*\)/g)) targets.push(m[1]);
  for (const m of para.matchAll(/(?:href|src|srcset)="([^"\s]+)"/g)) targets.push(m[1]);
  const out = [];
  out.siteInternal = false;
  for (let t of targets) {
    if (t.startsWith('/rewrite-anything/')) {
      out.siteInternal = true;
      continue;
    }
    const gh = new RegExp(`^https://github\\.com/${REPO}/(?:blob|tree)/[^/]+/(.+)$`).exec(t);
    if (gh) t = `/${gh[1]}`;
    else if (/^[a-z]+:/i.test(t) || t.startsWith('#')) continue;
    t = t.split('#')[0].split('?')[0];
    if (!t) continue;
    const abs = t.startsWith('/') ? path.join(root, t) : path.resolve(fileDir, t);
    if (abs.startsWith(root)) out.push(abs);
  }
  return out;
}

function numberCorpus(abs) {
  const files = [];
  if (!fs.existsSync(abs)) return { text: '', exists: false };
  if (fs.statSync(abs).isDirectory())
    files.push(...walk(abs, (p) => /\.(json|md|html|txt|svg)$/.test(p), [], 3).slice(0, 60));
  else files.push(abs);
  let text = '';
  for (const f of files) {
    let t = fs.readFileSync(f, 'utf8');
    if (t.length > 3_000_000) t = t.slice(0, 3_000_000);
    text += `\n${t}`;
    if (/(proof|parity)-report/.test(f))
      try {
        const s = JSON.parse(t).summary ?? {};
        text += `\n${s.pass}/${s.total} ${s.pass} of ${s.total} ${s.total} ${s.pass} ${s.fail}`;
      } catch {}
  }
  return { text, exists: true };
}

export function claimRows(root, area, id, title, files) {
  const unlinked = [];
  const broken = [];
  const unmatched = [];
  const siteOnly = [];
  let claims = 0;
  let matched = 0;
  for (const file of files) {
    const rel = path.relative(root, file);
    for (const c of numberClaims(fs.readFileSync(file, 'utf8'))) {
      claims += 1;
      const snippet = c.para.replace(/\s+/g, ' ').slice(0, 90);
      const links = linkedPaths(c.para, path.dirname(file), root);
      if (!links.length && links.siteInternal) {
        siteOnly.push(`${rel}: ${snippet}`);
        continue;
      }
      if (!links.length) {
        unlinked.push(`${rel}: ${snippet}`);
        continue;
      }
      const corpora = links.map(numberCorpus);
      if (corpora.every((k) => !k.exists)) {
        broken.push(`${rel}: ${snippet}`);
        continue;
      }
      const text = corpora.map((k) => k.text).join('\n');
      const missing = c.numbers.filter((n) => !new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d])`).test(text));
      if (missing.length) unmatched.push(`${rel}: ${missing.join(', ')} not found in the linked report (${snippet})`);
      else matched += 1;
    }
  }
  const bad = unlinked.length + broken.length;
  const detail = `${claims} paragraph(s) with a number: ${matched} matched a linked report, ${unlinked.length} without a link, ${broken.length} with a broken link, ${unmatched.length} with a number not found in the linked file, ${siteOnly.length} linking only to built site pages (not checkable here)`;
  const lines = [
    ...unlinked.map((x) => `no link: ${x}`),
    ...broken.map((x) => `broken link: ${x}`),
    ...unmatched.map((x) => `no match: ${x}`),
    ...siteOnly.map((x) => `site page only: ${x}`),
  ];
  const status = bad ? 'fail' : unmatched.length || siteOnly.length ? 'manual' : 'pass';
  return [row(id, area, title, status, [detail, ...lines.slice(0, 12)].join('\n'))];
}

// ---------------------------------------------------------------- offline checks

/** The pre-rename name appears in no tracked file (scripts/old-name-scan.mjs; the CI test fails on any hit). */
export function oldName(root) {
  const title = 'The pre-rename name appears in no tracked file (paths and contents)';
  let hits;
  try {
    hits = scanOldName(root);
  } catch {
    return row('old-name', 'Claims', title, 'manual', 'not a git checkout');
  }
  return row('old-name', 'Claims', title, hits.length ? 'fail' : 'pass', hits.slice(0, 12).map((h) => `${h.file}:${h.line}`).join('\n'));
}

function claims(root) {
  const readme = [path.join(root, 'README.md')].filter(fs.existsSync);
  const site = walk(path.join(root, 'site/src/content/docs'), (p) => /\.mdx?$/.test(p) && !p.includes('/synced/'));
  return [
    ...claimRows(root, 'Claims', 'claims-readme', 'Every number in the README links a committed report and matches it', readme),
    ...claimRows(root, 'Claims', 'claims-site', 'Every number on the docs site links a committed report and matches it', site),
  ];
}

function readmeBasics(root) {
  const readme = read(root, 'README.md');
  const pkg = JSON.parse(read(root, 'package.json') || '{}');
  const rows = [];
  const soon = readme.split('\n').filter((l) => /coming soon|stay tuned|\bsoon\b/i.test(l));
  rows.push(
    row('readme-no-hype', 'Claims', 'Nothing "coming soon" in the README', soon.length ? 'fail' : 'pass', soon.slice(0, 3).join('\n')),
  );
  const m = /`?(\d+\.\d+\.\d+(?:-[\w.]+)?)`?\)?\./.exec(readme.match(/Interfaces and the report[\s\S]*?\)\./)?.[0] ?? '');
  const mentioned = readme.match(/\(`?(\d+\.\d+\.\d+-alpha[\w.]*)`?\)/)?.[1];
  rows.push(
    row(
      'readme-version',
      'Claims',
      'The version named in the README banner matches package.json',
      !mentioned ? 'pass' : mentioned === pkg.version ? 'pass' : 'fail',
      mentioned ? `README says ${mentioned}, package.json says ${pkg.version}${m ? '' : ''}` : 'no version named',
    ),
  );
  const stale = readme.split('\n').filter((l) => /arrive with the next npm release/i.test(l));
  rows.push(
    row('readme-release-notes', 'Claims', 'README does not promise things "with the next release" that the package already has', stale.length ? 'fail' : 'pass', stale.join('\n')),
  );
  return rows;
}

function showcases(root) {
  const readme = read(root, 'README.md');
  const rows = [];
  const links = linkedPaths(readme, root, root);
  const missing = [...new Set(links)].filter((p) => !fs.existsSync(p)).map((p) => path.relative(root, p));
  rows.push(row('readme-links', 'Showcases', 'Every file the README links or embeds exists', missing.length ? 'fail' : 'pass', missing.slice(0, 10).join('\n')));
  // only the repository's own examples/ folder (a file such as docs/x/examples/y.txt is not an example folder)
  const exRoot = `${path.join(root, 'examples')}${path.sep}`;
  const dirs = [
    ...new Set(
      links.filter((p) => p.startsWith(exRoot)).map((p) => path.join(exRoot, p.slice(exRoot.length).split(path.sep)[0])),
    ),
  ].filter((d) => fs.existsSync(d) && fs.statSync(d).isDirectory());
  const noReport = dirs.filter(
    (d) => fs.existsSync(d) && walk(d, (p) => /((proof|parity)-report.*\.json|report\.json|index\.html)$/.test(p), [], 4).length === 0,
  );
  rows.push(
    row(
      'showcase-reports',
      'Showcases',
      'Every example the README links holds a committed report',
      noReport.length ? 'fail' : 'pass',
      `${dirs.length} example folder(s) linked${noReport.length ? `; no report in: ${noReport.map((d) => path.relative(root, d)).join(', ')}` : ''}`,
    ),
  );
  const posters = walk(path.join(root, 'brand/posters'), (p) => /\.png$/.test(p)).length;
  rows.push(row('posters', 'Brand', 'Brand posters and launch kit are committed', posters >= 10 && exists(root, 'launch/README.md') ? 'pass' : 'fail', `${posters} poster PNG(s) under brand/posters, launch/README.md ${exists(root, 'launch/README.md') ? 'present' : 'missing'}`));
  return rows;
}

function packsVsLedger(root) {
  const cli = path.join(root, 'dist/src/cli.js');
  if (!exists(root, 'dist/src/cli.js')) return [row('packs-ledger', 'Packs', 'Pack status claims match the proof ledger', 'manual', 'run npm run build first')];
  if (!exists(root, 'proofs'))
    return [row('packs-ledger', 'Packs', 'Pack status claims match the proof ledger', 'manual', 'no ledger pulled: run `node dist/src/cli.js ledger pull`')];
  const r = sh(root, process.execPath, [cli, 'pack', 'catalog', '--json']);
  let packs = [];
  try {
    packs = JSON.parse(r.stdout).packs;
  } catch {
    return [row('packs-ledger', 'Packs', 'Pack status claims match the proof ledger', 'manual', 'catalog did not run')];
  }
  const files = [path.join(root, 'README.md'), ...walk(path.join(root, 'site/src/content/docs'), (p) => /\.mdx?$/.test(p) && !p.includes('/synced/'))];
  const rank = { experimental: 0, verified: 1, stable: 2 };
  const over = [];
  for (const f of files)
    for (const line of fs.readFileSync(f, 'utf8').split('\n'))
      for (const p of packs)
        if (line.includes(p.id)) {
          const claimed = /\bstable\b/i.test(line) ? 'stable' : /\bverified\b/i.test(line) && !/not verified|unverified/i.test(line) ? 'verified' : null;
          if (claimed && rank[claimed] > (rank[p.status] ?? 0)) over.push(`${path.relative(root, f)}: ${p.id} is ${p.status} in the ledger but the text says ${claimed}`);
        }
  const verified = packs.filter((p) => p.status !== 'experimental');
  const rows = [row('packs-ledger', 'Packs', 'No document claims a pack status higher than the proof ledger gives', over.length ? 'fail' : 'pass', over.slice(0, 8).join('\n') || `${packs.length} packs, ${verified.length} verified or stable`)];
  const byMode = (m) => verified.filter((p) => p.mode === m).length;
  rows.push(row('verified-api', 'PLAN 6', 'API mode: at least 2 backend pairs verified in the ledger', byMode('api') >= 2 ? 'pass' : 'fail', `${byMode('api')} verified API pack(s)`));
  rows.push(row('verified-app', 'PLAN 6', 'App mode: at least 1 verified pack in the ledger (iOS and Android proven on 2 real apps)', byMode('app') >= 1 ? 'pass' : 'fail', `${byMode('app')} verified app pack(s); hosted iOS proof status is in docs/proof-requirements.md`));
  return rows;
}

function apps(root) {
  const reports = walk(path.join(root, 'examples'), (p) => /(proof|parity)-report.*\.json$/.test(p));
  const appDirs = new Set();
  for (const f of reports)
    try {
      if (JSON.parse(fs.readFileSync(f, 'utf8')).mode === 'app') appDirs.add(path.relative(path.join(root, 'examples'), f).split('/')[0].replace(/-(swiftui|compose|both-natives)$/, ''));
    } catch {}
  return [
    row('two-real-apps', 'PLAN 6', 'App mode proven on at least 2 real open-source apps (committed app reports)', appDirs.size >= 2 ? 'pass' : 'fail', `${appDirs.size} distinct app(s) with a committed app report: ${[...appDirs].join(', ')}`),
  ];
}

function tools(root, { selftestOutcome } = {}) {
  const rows = [];
  const cli = path.join(root, 'dist/src/cli.js');
  if (!exists(root, 'dist/src/cli.js')) return [row('tools', 'Docs', 'docs check, badges and agent files are current', 'manual', 'run npm run build first')];
  const docs = sh(root, process.execPath, [cli, 'docs', 'check']);
  rows.push(row('docs-check', 'Docs', 'rwa docs check passes (links, anchors, repo paths)', docs.status === 0 ? 'pass' : 'fail', (docs.stdout + docs.stderr).trim().split('\n').slice(0, 6).join('\n')));
  const badges = sh(root, process.execPath, ['scripts/badges.mjs', '--check']);
  rows.push(row('badges-current', 'Claims', 'Committed match badges are current (regenerated from the reports they show)', badges.status === 0 ? 'pass' : 'fail', (badges.stdout + badges.stderr).trim().split('\n').slice(0, 4).join('\n')));
  const agents = sh(root, process.execPath, [cli, 'agents', 'sync', '--check']);
  rows.push(row('agents-sync', 'Agents', 'Plugin, marketplace and llms-full.txt are up to date', agents.status === 0 ? 'pass' : 'fail', (agents.stdout + agents.stderr).trim().split('\n').slice(0, 4).join('\n')));
  const ran = { success: 0, failure: 1 }[selftestOutcome];
  const trust = ran !== undefined
    ? { status: ran, stdout: `the self-test step of this CI run: ${selftestOutcome}`, stderr: '' }
    : sh(root, process.execPath, [cli, 'selftest', '--compare', 'docs/trust/selftest.json', '--min-catch', '70', '--docs', 'README.md,docs/trust.md']);
  rows.push(row('trust-current', 'PLAN 6', 'Trust: judge self-test result committed, current and published in the README', trust.status === 0 ? 'pass' : 'fail', (trust.stdout + trust.stderr).trim().split('\n').slice(-3).join('\n')));
  return rows;
}

function community(root) {
  const rows = [];
  const files = ['LICENSE', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md', 'GOVERNANCE.md', 'MAINTAINERS.md', 'SUPPORT.md', '.github/CODEOWNERS', 'docs/threat-model.md', 'rfcs/README.md', 'docs/policies/versioning.md', '.github/workflows/release.yml', '.github/dependabot.yml', 'action.yml', 'llms.txt'];
  const missing = files.filter((f) => !exists(root, f));
  rows.push(row('community-files', 'Community', 'Security, conduct, governance, support, licence, release and Action files exist', missing.length ? 'fail' : 'pass', missing.join(', ')));
  const forms = fs.existsSync(path.join(root, '.github/ISSUE_TEMPLATE')) ? fs.readdirSync(path.join(root, '.github/ISSUE_TEMPLATE')).length : 0;
  rows.push(row('issue-forms', 'Community', 'Issue forms exist (bug, feature, wrong verdict, new pack, mapping evidence, adapter)', forms >= 6 ? 'pass' : 'fail', `${forms} file(s) in .github/ISSUE_TEMPLATE`));
  const contrib = read(root, 'CONTRIBUTING.md');
  const pkg = JSON.parse(read(root, 'package.json'));
  const npmRuns = [...contrib.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
  const gone = [...new Set(npmRuns)].filter((s) => !pkg.scripts?.[s]);
  rows.push(row('contributing-path', 'Community', 'CONTRIBUTING commands exist (npm scripts it names are in package.json, npm ci / npm test present)', !gone.length && /npm ci/.test(contrib) && /npm test/.test(contrib) ? 'pass' : 'fail', gone.length ? `unknown npm scripts: ${gone.join(', ')}` : ''));
  const sec = read(root, 'SECURITY.md') + read(root, 'CODE_OF_CONDUCT.md');
  const hasMail = /[\w.+-]+@[\w-]+\.[\w.-]+/.test(sec);
  rows.push(row('contact-addresses', 'Community', 'Security and conduct contact addresses are published', hasMail ? 'pass' : 'manual', hasMail ? '' : 'OWNER: create the two addresses (Google Groups or aliases) and give them to a lane; GitHub private vulnerability reporting covers security meanwhile', true));
  rows.push(row('dco', 'Community', 'DCO text in CONTRIBUTING approved by the owner and enforced', 'manual', 'OWNER: approve the DCO and trademark wording as drafted (docs/policies/licensing.md, TRADEMARK.md); then enable the DCO check', true));
  const types = [
    ['pack', 'templates/pack', 'docs/packs/WRITING-A-PACK.md', 'test/pack-check.test.ts'],
    ['profile', 'templates/profile', 'CONTRIBUTING.md', 'test/scaffold.test.ts'],
    ['comparator', 'templates/comparator', 'docs/contributing/comparator.md', 'test/comparator-conformance.test.ts'],
    ['framework adapter', 'templates/framework-adapter', 'docs/assess-frameworks.md', 'test/frameworks.test.ts'],
    ['proof folder', 'templates/proof', 'docs/api-proofs.md', 'test/proof-scaffold.test.ts'],
    ['bench task', 'templates/bench-task', 'docs/rewrite-bench.md', 'test/bench.test.ts'],
    ['driver', 'templates/driver', 'docs/contributing/driver.md', 'test/drivers.test.ts'],
    ['API normaliser / sink', 'templates/api-adapter', 'docs/contributing/api-adapter.md', 'test/api-adapter.test.ts'],
    ['command adapter', 'templates/command-adapter', 'docs/contributing/command-adapter.md', 'test/command-adapter.test.ts'],
  ];
  const lacking = types.map(([n, t, g, c]) => [n, [t, g, c].filter((p) => !exists(root, p))]).filter(([, m]) => m.length);
  rows.push(row('extension-points', 'Community', 'Every extension type has a template, a guide and a conformance test', lacking.length ? 'fail' : 'pass', lacking.map(([n, m]) => `${n}: missing ${m.join(', ')}`).join('\n')));
  const schemas = walk(path.join(root, 'src/core/schema'), (p) => /\.v\d+\.json$/.test(p)).map((p) => path.basename(p));
  const v0 = schemas.filter((s) => /\.v0\.json$/.test(s));
  rows.push(row('schemas-v1', 'Contracts', 'Schemas are at v1 (frozen after the outsider gate)', v0.length ? 'manual' : 'pass', v0.length ? `still v0: ${v0.join(', ')}. v1 is frozen only after two outsiders finish from the docs alone (docs/policies/versioning.md)` : ''));
  rows.push(row('outsider-gate', 'Community', 'Two outsiders worked from the docs alone (a pack to experimental, a command adapter through conformance)', 'manual', 'OWNER: invite them (recommended: the existing contributor first); record every question as a docs fix', true));
  rows.push(oldName(root));
  const scripts = pkg.scripts ?? {};
  const hooks = ['preinstall', 'install', 'postinstall'].filter((h) => scripts[h]);
  rows.push(row('no-install-scripts', 'Contracts', 'No install scripts in the package', hooks.length ? 'fail' : 'pass', hooks.join(', ')));
  const surface = exists(root, 'test/expected/cli-surface.json');
  rows.push(row('cli-snapshot', 'Contracts', 'CLI surface snapshot test exists', surface ? 'pass' : 'fail'));
  return rows;
}

function platform(root) {
  const rows = [];
  const wf = (f) => read(root, `.github/workflows/${f}`);
  rows.push(row('version-ci', 'PLAN 6', 'Monthly version CI is scheduled', /cron:/.test(wf('version-ci.yml')) ? 'pass' : 'fail'));
  rows.push(row('release-provenance', 'PLAN 6', 'Release workflow publishes with npm provenance on a version tag', /--provenance/.test(wf('release.yml')) && /tags:\s*\[?'v\*'/.test(wf('release.yml')) ? 'pass' : 'fail'));
  rows.push(row('npm-trusted', 'Release', 'npm trusted publishing configured for the package', 'manual', 'OWNER: npmjs.com, package Settings, Trusted Publisher: GitHub Actions, repository rewrite-anything, workflow release.yml (docs/policies/versioning.md#releasing)', true));
  const agents = ['claude', 'cursor', 'codex'].filter((a) => fs.existsSync(path.join(root, 'src/agents')) && walk(path.join(root, 'src/agents'), (p) => new RegExp(a, 'i').test(fs.readFileSync(p, 'utf8'))).length);
  rows.push(row('three-agents', 'PLAN 6', 'Works with at least 3 agents (Claude Code, Codex, Cursor): written by `rwa init`, live-run status stated in docs/agents.md', agents.length >= 3 && exists(root, 'docs/agents.md') ? 'pass' : 'fail', `init knows: ${agents.join(', ')}`));
  rows.push(row('docs-site', 'PLAN 6', 'Docs site sources and deploy workflow exist', exists(root, 'site/astro.config.mjs') && exists(root, '.github/workflows/docs.yml') ? 'pass' : 'fail'));
  const trust = exists(root, 'docs/trust/selftest.json') && /noiseFloor/.test(read(root, 'examples/streakly-swiftui/proof/proof-report.v0.json'));
  rows.push(row('trust-published', 'PLAN 6', 'Noise floor and mutation catch rate are committed', trust ? 'pass' : 'fail', 'docs/trust/selftest.json and the noiseFloor block of the Streakly report'));
  rows.push(row('ci-ok', 'PLAN 6', 'CI has one required aggregate check (`ci-ok`)', /ci-ok:/.test(wf('ci.yml')) ? 'pass' : 'fail'));
  return rows;
}

const OFFLINE = [claims, readmeBasics, showcases, packsVsLedger, apps, tools, community, platform];

// ---------------------------------------------------------------- online checks (gh)

function gh(root, args) {
  const r = sh(root, 'gh', args);
  return r.status === 0 ? r.stdout.trim() : null;
}

function online(root) {
  const rows = [];
  if (spawnSync('gh', ['--version']).status !== 0) return [row('gh', 'GitHub', 'GitHub settings can be read', 'manual', 'gh CLI not available')];
  const repo = gh(root, ['api', `repos/${REPO}`, '--jq', '[.owner.type,.description,.has_discussions,(.topics|length),.has_pages]|@json']);
  if (!repo) return [row('gh', 'GitHub', 'GitHub settings can be read', 'manual', 'gh api failed (not logged in or rate limited)')];
  const [ownerType, description, discussions, topics] = JSON.parse(repo);
  rows.push(row('org', 'GitHub', 'Repository lives in an organisation', ownerType === 'Organization' ? 'pass' : 'manual', 'OWNER: create the organisation and transfer the repository (REVIEW-FABLE-COMMUNITY U1)', ownerType !== 'Organization'));
  rows.push(row('repo-description', 'GitHub', 'Repository description leads with proof', /prov|proof|parity/i.test(description ?? '') ? 'pass' : 'fail', description ?? ''));
  rows.push(row('topics', 'GitHub', 'Repository has at least 5 topics', topics >= 5 ? 'pass' : 'fail', `${topics} topic(s)`));
  rows.push(row('discussions', 'GitHub', 'Discussions enabled', discussions ? 'pass' : 'fail'));
  rows.push(row('discussions-category', 'GitHub', 'Discussions category "migration-requests" exists and #112 is pinned', 'manual', 'OWNER: no API for creating a category or pinning', true));
  const pvr = gh(root, ['api', `repos/${REPO}/private-vulnerability-reporting`, '--jq', '.enabled']);
  rows.push(row('private-vuln', 'GitHub', 'Private vulnerability reporting is on', pvr === 'true' ? 'pass' : 'fail'));
  const rules = gh(root, ['api', `repos/${REPO}/rules/branches/main`, '--jq', '[.[]|.parameters.required_status_checks[]?.context]|@json']);
  rows.push(row('main-protected', 'GitHub', 'main requires the ci-ok check', rules?.includes('ci-ok') ? 'pass' : 'fail', rules ?? 'no rule found'));
  const gfi = gh(root, ['issue', 'list', '-R', REPO, '--label', 'good first issue', '--state', 'open', '--limit', '200', '--json', 'number', '--jq', 'length']);
  rows.push(row('good-first-issues', 'PLAN 6', '15 or more open good first issues', Number(gfi) >= 15 ? 'pass' : 'fail', `${gfi} open`));
  const lb = gh(root, ['issue', 'list', '-R', REPO, '--label', 'launch-blocker', '--state', 'open', '--limit', '200', '--json', 'number', '--jq', 'length']);
  rows.push(row('launch-blockers', 'PLAN 6', 'No open launch-blocker issue', lb === '0' ? 'pass' : lb === null ? 'manual' : 'fail', `${lb} open`));
  const ci = gh(root, ['run', 'list', '-R', REPO, '--workflow', 'ci.yml', '--branch', 'main', '--status', 'completed', '--limit', '1', '--json', 'conclusion', '--jq', '.[0].conclusion']);
  rows.push(row('ci-green', 'PLAN 6', 'CI is green on main', ci === 'success' ? 'pass' : 'fail', ci ?? 'unknown'));
  const npm = sh(root, 'npm', ['view', 'rewrite-anything', 'dist-tags', '--json']);
  let tags = {};
  try { tags = JSON.parse(npm.stdout); } catch {}
  const pkg = JSON.parse(read(root, 'package.json'));
  rows.push(row('npm-published', 'Release', 'The package.json version is published to npm', Object.values(tags).includes(pkg.version) ? 'pass' : 'manual', `dist-tags: ${JSON.stringify(tags)}; package.json ${pkg.version} (a main-session release step)`));
  rows.push(row('logo-permissions', 'Brand', 'Permission e-mails for third-party logos (if any are used) are answered', 'manual', 'OWNER: logos are shown only where the owner\'s guideline allows referential use (brand/THIRD-PARTY-LOGOS.md); for the rest (React, Next.js, Expo, Flutter, Express, Spring, WordPress and others) a permission e-mail is needed before a logo can be added', true));
  return rows;
}

// ---------------------------------------------------------------- output

export function runReadiness(root = defaultRoot, { online: withOnline = false, selftestOutcome } = {}) {
  const rows = OFFLINE.flatMap((f) => f(root, { selftestOutcome }));
  if (withOnline) rows.push(...online(root));
  return rows;
}

export function summary(rows) {
  const n = (s) => rows.filter((r) => r.status === s).length;
  return { pass: n('pass'), fail: n('fail'), manual: n('manual'), total: rows.length, ownerOnly: rows.filter((r) => r.owner && r.status !== 'pass').length };
}

export function toMarkdown(rows, { generated = true } = {}) {
  const s = summary(rows);
  const icon = { pass: 'PASS', fail: 'FAIL', manual: 'MANUAL' };
  const lines = [];
  if (generated) lines.push('<!-- Generated by `node scripts/readiness.mjs --write`. Do not edit by hand. -->', '');
  lines.push('# Launch readiness', '');
  lines.push('A machine-checked report against the launch-ready bar in the plan (section 6) and the community review. It runs in CI as informational output (`node scripts/readiness.mjs`).');
  lines.push('This page holds the offline checks, so it is reproducible from a checkout; the CI summary also reads GitHub settings and issue counts (`--online`).', '');
  lines.push(`**${s.pass} pass, ${s.fail} fail, ${s.manual} manual** (${s.total} checks; ${s.ownerOnly} still need the owner).`, '');
  lines.push('| Area | Check | Status |', '|---|---|---|');
  for (const r of rows) lines.push(`| ${r.area} | ${r.title}${r.owner ? ' (owner step)' : ''} | ${icon[r.status]} |`);
  const details = rows.filter((r) => r.detail && r.status !== 'pass');
  if (details.length) {
    lines.push('', '## Details', '');
    for (const r of details) lines.push(`### ${r.title}`, '', `Status: ${icon[r.status]}`, '', '```text', r.detail, '```', '');
  }
  lines.push('', '## Adding a check', '', 'Add a function returning rows (`{ id, area, title, status, detail }`) to `OFFLINE` (files only) or `ONLINE` (needs `gh`) in `scripts/readiness.mjs`, then a case in `test/readiness.test.ts`.', '');
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--selftest-outcome');
  const rows = runReadiness(defaultRoot, { online: args.includes('--online'), selftestOutcome: at >= 0 ? args[at + 1] : undefined });
  if (args.includes('--write')) {
    const offline = args.includes('--online') ? rows : rows;
    fs.writeFileSync(path.join(defaultRoot, 'docs/readiness.md'), `${toMarkdown(offline)}\n`);
  }
  if (args.includes('--json')) console.log(JSON.stringify({ summary: summary(rows), rows }, null, 2));
  else {
    console.log(toMarkdown(rows, { generated: false }));
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${toMarkdown(rows, { generated: false })}\n`);
  }
  process.exit(args.includes('--strict') && summary(rows).fail ? 1 : 0);
}
