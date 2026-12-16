// Real numbers for posters, read from committed reports in this repo. Nothing is typed by hand.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson } from './lib.mjs';

const R = (...p) => path.join(ROOT, ...p);
/** The final recorded run of each Streakly iOS screen (the pairs the 5 of 5 is about). */
export const REC = 'examples/streakly-swiftui/trust/recorded';
const rel = (f) => path.relative(ROOT, f);

function appBoard(dir) {
  const report = readJson(R(dir, 'proof-report.v0.json'));
  const board = readJson(R(dir, 'board.json'));
  return {
    title: board.title,
    flat: (board.flats ?? [])[0] ?? '#FFFFFF',
    thresholds: board.thresholds,
    summary: report.summary,
    device: report.environment.device,
    appearance: report.environment.appearance,
    deviceName: (report.environment.tools.device ?? report.environment.device).replace(/ \([^)]*\)/, '').replace(/, One UI$/, ''),
    tools: report.environment.tools,
    generated: report.generated,
    noise: report.noiseFloor,
    screens: board.screens.map((s) => ({ id: s.screen, route: s.route, status: s.status, runs: s.iterations, first: s.firstInk, ink: s.ink })),
    source: rel(R(dir, 'proof-report.v0.json')),
  };
}

function apiPair(dir, label) {
  const f = R(dir, 'proof-report.v0.json');
  const r = readJson(f);
  const cats = {};
  for (const x of r.results) for (const fi of x.metrics?.findings ?? []) cats[fi.category] = (cats[fi.category] ?? 0) + 1;
  return {
    label,
    from: r.direction.from.framework,
    to: r.direction.to.framework,
    ...r.summary,
    categories: Object.entries(cats).sort((a, b) => b[1] - a[1]),
    source: rel(f),
  };
}

function webProof() {
  const f = R('packs/react-web-to-expo/proof/README.md');
  const t = fs.readFileSync(f, 'utf8');
  const states = [...t.matchAll(/^\| ([a-z-]+) \| (PASS|FAIL)[^|]*\| (\d+) of (\d+) \| ([\d.]+) dp \| (\d+) % \| (\d+) \|/gm)].map((m) => ({ id: m[1], verdict: m[2], matched: +m[3], of: +m[4], pos: +m[5], size: +m[6] }));
  const seeded = [...t.matchAll(/^\| ([^|]+) \| (yes|no) \| ([^|]+) \|$/gm)].filter((m) => m[1].trim() !== 'Defect').map((m) => ({ name: m[1].trim(), caught: m[2] === 'yes' }));
  const posTol = +(t.match(/position (\d+) dp by edge/) ?? [])[1];
  if (!states.length || !seeded.length || !posTol) throw new Error(`could not parse ${rel(f)} (states ${states.length}, seeded ${seeded.length})`);
  const head = t.split(/^## Second sample/m)[0];
  const first = states.filter((s) => head.includes(`| ${s.id} | ${s.verdict}`));
  const sample = (head.match(/^- Original: `([^`]+)`/m) ?? [])[1] ?? 'sample';
  // The gate of the pack is its latest samples, not sample 1: the pre-registered runs on samples 3 and 4.
  const gateOf = (file, re) => {
    const g = R('packs/react-web-to-expo/proof', file);
    const rows = [...fs.readFileSync(g, 'utf8').matchAll(re)].map((m) => m[1]);
    if (!rows.length) throw new Error(`could not parse the state table of ${rel(g)}`);
    return { pass: rows.filter((v) => v === 'PASS').length, total: rows.length, source: rel(g) };
  };
  const gate = {
    habit: gateOf('habit-tracker/README.md', /^\| [a-z-]+ \| \**(PASS|FAIL)\**\s*\|/gm),
    todomvc: gateOf('todomvc/README.md', /^\| [a-z-]+ \| \**(PASS|FAIL)\**\s*\|/gm),
  };
  return { states, first, sample, seeded, posTol, gate, source: rel(f) };
}

/**
 * Packs the proof ledger counts as verified (`rwa pack check`), as a committed snapshot because this kit has no ledger.
 * scripts/check-proofs.mjs fails when the snapshot and the ledger disagree. A poster may claim a verdict only for these.
 */
export function verifiedPacks() {
  return readJson(R('brand/posters/pack-status.json')).verified;
}

function selftest() {
  const f = R('docs/trust/selftest.json');
  const s = readJson(f);
  return { ...s.summary, noise: s.noiseFloor, source: rel(f), mutations: s.mutations?.length ?? 0 };
}

function packInfo(id) {
  const y = fs.readFileSync(R('packs', id, 'pack.yaml'), 'utf8');
  const g = (re) => (y.match(re) ?? [])[1]?.trim();
  // The brand kit is standalone (no ledger here): these three packs are experimental, so that is the default.
  return { id, title: g(/^title: (.+)$/m), status: g(/^status: (\w+)/m) ?? 'experimental', fromFw: g(/^from:\n\s+framework: (.+)$/m), toFw: g(/^to:\n\s+framework: (.+)$/m), mode: g(/^mode: (.+)$/m) };
}

/** One plain backend finding: requests where the old server answers 2xx and the new one crashes (5xx). */
function apiCrash(dir) {
  const f = R(dir, 'proof-report.v0.json');
  const r = readJson(f);
  const hits = r.results.filter((x) => x.metrics?.oldStatus >= 200 && x.metrics?.oldStatus < 300 && x.metrics?.newStatus >= 500);
  if (!hits.length) throw new Error(`no 2xx-vs-5xx finding in ${rel(f)}`);
  const sum = (hits[0].metrics.findings ?? []).find((fi) => fi.category === 'status')?.summary ?? '';
  const m = sum.match(/^(GET|POST|PUT|PATCH|DELETE) (\S+)/);
  if (!m) throw new Error(`cannot read the request line from ${hits[0].id} in ${rel(f)}`);
  const same = hits.filter((x) => (x.metrics.findings ?? []).some((fi) => fi.summary?.startsWith(`${m[1]} ${m[2]} `)));
  return { from: r.direction.from.framework, to: r.direction.to.framework, method: m[1], path: m[2], oldStatus: hits[0].metrics.oldStatus, newStatus: hits[0].metrics.newStatus, sameRequest: same.length, crashes: hits.length, total: r.summary.total, source: rel(f) };
}
function apiPass(dir) {
  const f = R(dir, 'proof-report.v0.json');
  const r = readJson(f);
  const ids = r.corpus.items.map((i) => i.id);
  const tables = ids.filter((i) => i.startsWith('db:')).length;
  const access = ids.filter((i) => i.startsWith('permission:')).length;
  // one real request and its answer, the same on both sides: the first passing result whose old status is 200
  const first = r.results.find((x) => x.status === 'pass' && x.metrics?.oldStatus === 200 && x.metrics?.newStatus === 200);
  const sample = first ? { request: r.corpus.items.find((i) => i.id === first.id)?.locator, status: first.metrics.oldStatus } : null;
  if (!sample?.request) throw new Error(`no passing 200 request with a locator in ${rel(f)}`);
  return { from: r.direction.from.framework, to: r.direction.to.framework, ...r.summary, requests: ids.length - tables - access, tables, access, sample, source: rel(f) };
}

/** The first-run difference we caught and fixed on the iOS Settings screen, read from the sample's MAPPING.md. */
function caughtFix() {
  const f = R('examples/streakly-swiftui/MAPPING.md');
  const t = fs.readFileSync(f, 'utf8');
  const m = t.match(/^\| `RNSwitch` \(Settings[^|]*\| x (-?[\d/]+), y (-?[\d/]+) pt \| settings #(\d+) ink ([\d.]+)% [^|]*-> #(\d+) ([\d.]+)% \|$/m);
  if (!m) throw new Error(`could not read the RNSwitch row in ${rel(f)}`);
  const num = (v) => v.split('/').map(Number).reduce((a, b) => a / b);
  // the clean first-try capture and the changed spot the comparator reported for it
  const dir = 'examples/streakly-swiftui/trust/defects/settings-0001';
  const res = readJson(R(dir, 'result.json'));
  const spot = [...(res.pixel?.clusters ?? [])].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (res.iteration !== 1 || !spot) throw new Error(`${dir}/result.json: expected the first run with a diff cluster`);
  return { what: 'switch', screen: 'settings', dxPt: num(m[1]), dyPt: num(m[2]), fromRun: +m[3], firstInk: +m[4], fixedRun: +m[5], fixedInk: +m[6], original: `${REC}/settings/original.png`, firstTry: `${dir}/native.png`, spot: { x: spot.x, y: spot.y, w: spot.w, h: spot.h }, source: rel(f) };
}

/** Vue to React: pages that pass at desktop size (results with id ending @desktop-1280), the route of each page. */
function vueReact() {
  const dir = 'packs/vue-to-react/proof';
  const f = R(dir, 'results', 'proof-report.v0.json');
  const r = readJson(f);
  const desk = r.results.filter((x) => x.id.endsWith('@desktop-1280'));
  if (!desk.length) throw new Error(`no @desktop-1280 results in ${rel(f)}`);
  const route = (id) => r.corpus.items.find((i) => i.id === id)?.locator;
  const img = (state, side) => `${dir}/img/${state}@desktop-1280-${side}.png`;
  return { from: r.direction.from.framework, to: r.direction.to.framework, pages: desk.length, pass: desk.filter((x) => x.status === 'pass').length, sizes: new Set(r.results.map((x) => x.id.split('@')[1])).size, route, img, shown: 'article', source: rel(f) };
}

/** Laravel to Express, planted bugs: the email that went to the wrong person (effect-missing + effect-extra of one step). */
function laravelEmail() {
  const f = R('examples/api-laravel-express/results/planted-bugs/findings.json');
  const r = readJson(f);
  const all = r.findings ?? [];
  const missing = all.filter((x) => x.category === 'effect-missing' && /email to (\S+)/.test(x.id));
  for (const m of missing) {
    const extra = all.find((x) => x.category === 'effect-extra' && x.step === m.step && /email to (\S+)/.test(x.id));
    if (!extra) continue;
    const to = (x) => x.id.match(/email to (\S+)$/)[1];
    const subject = m.evidence?.old?.[0];
    if (!subject || extra.evidence?.new?.[0] !== subject) continue;
    const n = (x) => +((x.summary.match(/sends (\d+) email/) ?? [])[1] ?? 0);
    return { step: m.step, before: { to: to(m), subject, count: n(m) }, after: { to: to(extra), subject, count: n(extra) }, source: rel(f) };
  }
  throw new Error(`no email sent to a different person (effect-missing + effect-extra of one step) in ${rel(f)}`);
}

/** Laravel to Express: mails per side, from the README row "side effects seen". The hero says "emails" only because of this. */
function laravelMails() {
  const f = R('examples/api-laravel-express/README.md');
  const m = fs.readFileSync(f, 'utf8').match(/^\| side effects seen \| (\d+) mails and (\d+) webhook calls on each side, identical \|$/m);
  if (!m) throw new Error(`could not read the "side effects seen" row of ${rel(f)}: the hero may no longer say "emails"`);
  return { mails: +m[1], webhooks: +m[2], source: rel(f) };
}

/** Read lazily: a poster that needs one of these fails alone, `rwa poster` for other packs keeps working. */
function lazy(o, name, fn) {
  let v;
  Object.defineProperty(o, name, { enumerable: true, get: () => (v ??= fn()) });
  return o;
}

export function loadData() {
  const d = {
    ios: appBoard('examples/streakly-swiftui/proof'),
    android: appBoard('examples/streakly-compose/proof'),
    apiExpress: apiPair('examples/api-realworld/results/gin-vs-express', 'Gin to Express'),
    apiFlask: apiPair('examples/api-realworld/results/gin-vs-flask', 'Gin to Flask'),
    nextExpress: apiPass('examples/nextjs-realworld-express/results/nextjs-vs-express'),
    web: webProof(),
    verified: verifiedPacks(),
    trust: selftest(),
    packs: ['expo-to-swiftui', 'expo-to-compose', 'react-web-to-expo'].map(packInfo),
    toolVersion: readJson(R('package.json')).version,
  };
  lazy(d, 'caught', caughtFix);
  lazy(d, 'vue', vueReact);
  lazy(d, 'email', laravelEmail);
  lazy(d, 'mails', laravelMails);
  lazy(d, 'iosBands', () => {
    const fx = readJson(R(REC, '..', 'fixture.json'));
    return { top: fx.statusBarPt, bottom: fx.homeIndicatorPt, flat: fx.flats[0] };
  });
  lazy(d, 'crash', () => apiCrash('examples/api-realworld/results/gin-vs-express'));
  return d;
}
