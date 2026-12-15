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
  return { states, seeded, posTol, source: rel(f) };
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

export function loadData() {
  return {
    ios: appBoard('examples/streakly-swiftui/parity'),
    android: appBoard('examples/streakly-compose/parity'),
    apiExpress: apiPair('examples/api-realworld/results/gin-vs-express', 'Gin to Express'),
    apiFlask: apiPair('examples/api-realworld/results/gin-vs-flask', 'Gin to Flask'),
    web: webProof(),
    trust: selftest(),
    packs: ['expo-to-swiftui', 'expo-to-compose', 'react-web-to-expo'].map(packInfo),
    toolVersion: readJson(R('package.json')).version,
  };
}
