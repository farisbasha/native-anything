// Real numbers for posters, read from committed reports in this repo. Nothing is typed by hand.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson } from './lib.mjs';

const R = (...p) => path.join(ROOT, ...p);
const rel = (f) => path.relative(ROOT, f);

function appBoard(dir) {
  const report = readJson(R(dir, 'parity-report.v0.json'));
  const board = readJson(R(dir, 'board.json'));
  return {
    title: board.title,
    thresholds: board.thresholds,
    summary: report.summary,
    device: report.environment.device,
    appearance: report.environment.appearance,
    deviceName: (report.environment.tools.device ?? report.environment.device).replace(/ \([^)]*\)/, '').replace(/, One UI$/, ''),
    tools: report.environment.tools,
    generated: report.generated,
    noise: report.noiseFloor,
    screens: board.screens.map((s) => ({ id: s.screen, route: s.route, status: s.status, runs: s.iterations, first: s.firstInk, ink: s.ink })),
    source: rel(R(dir, 'parity-report.v0.json')),
  };
}

function apiPair(dir, label) {
  const f = R(dir, 'parity-report.v0.json');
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
  return { states, first, sample, seeded, posTol, source: rel(f) };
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
  const f = R(dir, 'parity-report.v0.json');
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
  const f = R(dir, 'parity-report.v0.json');
  const r = readJson(f);
  const ids = r.corpus.items.map((i) => i.id);
  const tables = ids.filter((i) => i.startsWith('db:')).length;
  const access = ids.filter((i) => i.startsWith('permission:')).length;
  return { from: r.direction.from.framework, to: r.direction.to.framework, ...r.summary, requests: ids.length - tables - access, tables, access, source: rel(f) };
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
  return { what: 'switch', screen: 'settings', dxPt: num(m[1]), dyPt: num(m[2]), fromRun: +m[3], firstInk: +m[4], fixedRun: +m[5], fixedInk: +m[6], firstTry: `${dir}/native.png`, spot: { x: spot.x, y: spot.y, w: spot.w, h: spot.h }, source: rel(f) };
}

/** Read lazily: a poster that needs one of these fails alone, `rwa poster` for other packs keeps working. */
function lazy(o, name, fn) {
  let v;
  Object.defineProperty(o, name, { enumerable: true, get: () => (v ??= fn()) });
  return o;
}

export function loadData() {
  const d = {
    ios: appBoard('examples/streakly-swiftui/parity'),
    android: appBoard('examples/streakly-compose/parity'),
    apiExpress: apiPair('examples/api-realworld/results/gin-vs-express', 'Gin to Express'),
    apiFlask: apiPair('examples/api-realworld/results/gin-vs-flask', 'Gin to Flask'),
    nextExpress: apiPass('examples/nextjs-realworld-express/results/nextjs-vs-express'),
    web: webProof(),
    trust: selftest(),
    packs: ['expo-to-swiftui', 'expo-to-compose', 'react-web-to-expo'].map(packInfo),
    toolVersion: readJson(R('package.json')).version,
  };
  lazy(d, 'caught', caughtFix);
  lazy(d, 'crash', () => apiCrash('examples/api-realworld/results/gin-vs-express'));
  return d;
}
