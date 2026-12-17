#!/usr/bin/env node
// Every committed capture set with a recorded proof report must reproduce its numbers offline.
//  - docs/trust/capture-sets.json lists the full-resolution original/native pairs behind each recorded report, with the
//    device geometry (scale, status bar, home indicator) the judge needs. The geometry is stored, never searched for.
//  - each covered screen is re-judged with the CURRENT judge: ink, content and raw match within 0.01, largest cluster exact;
//    a report that says `pass` must also pass the pixel rule. The tool version that recorded the report is printed next to
//    the version that re-judged it (an older judge cannot be run here: when the judge changes on purpose, a set that stops
//    reproducing must be re-generated from its captures and the manifest updated in the same change).
//  - every pixel (replica) proof report in the repository is either listed as a set, byte-identical to a listed report
//    (a pack or plugin copy), or on the `displayOnly` list with a reason. Nothing is skipped silently.
//  - committed thumbnails (the 393 px board images) must equal the resized full-resolution capture, so a board can never
//    show a capture the numbers were not measured on. Thumbnails are never judged.
//  - derived boards (both-natives) must hold byte-identical images to their source sets and show the same ink numbers.
// Usage: node scripts/trust/check-captures.mjs [--manifest f] [--root dir] [--sample N] [--seed s] [--set id[,id]]
//   --sample N  re-judge only N screens per set (picked from --seed, default $GITHUB_SHA); every structural check still runs.
//   no --sample re-judges every screen of every set (the weekly run).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readPng, resize } from '../../dist/src/core/util/png.js';
import { capturePath, coveredScreens, defaultRoot, loadManifest, pixelPass, readJson, recordedResults, rejudge } from './capture-sets.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const root = path.resolve(opt('--root', defaultRoot));
const manifestFile = path.resolve(opt('--manifest', path.join(root, 'docs/trust/capture-sets.json')));
const sample = Number(opt('--sample', 0));
const seed = opt('--seed', process.env.GITHUB_SHA ?? '0');
const only = opt('--set', '')
  .split(',')
  .filter(Boolean);
const TOL = 0.01;
const THUMB_WIDTH = 393;

const manifest = loadManifest(root, manifestFile);
const toolVersion = (() => {
  try {
    return readJson(defaultRoot, 'package.json').version;
  } catch {
    return 'unknown';
  }
})();
let bad = 0;
const fail = (id, msg) => {
  console.error(`FAIL ${id}: ${msg}`);
  bad++;
};
const md5 = (f) => createHash('md5').update(fs.readFileSync(f)).digest('hex');
const pick = (screens, id) => {
  if (!sample || sample >= screens.length) return screens;
  const sorted = [...screens].sort();
  const start = Number.parseInt(createHash('sha1').update(`${seed}:${id}`).digest('hex').slice(0, 8), 16) % sorted.length;
  return Array.from({ length: sample }, (_, i) => sorted[(start + i) % sorted.length]);
};

/* 1. every pixel proof report is accounted for */
function pixelReports() {
  const out = [];
  const skip = new Set(['node_modules', 'dist', '.git', 'site']);
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'proof-report.v0.json') {
        try {
          const r = JSON.parse(fs.readFileSync(p, 'utf8'));
          const px = (r.results ?? []).some((x) => typeof x.metrics?.inkMatch === 'number');
          if (px && r.comparator?.id === 'replica') out.push(path.relative(root, p));
        } catch {
          fail(path.relative(root, p), 'not valid JSON');
        }
      }
    }
  };
  for (const d of ['examples', 'packs', 'plugins', 'bench'])
    if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));
  return out.sort();
}
const listed = new Map(manifest.sets.map((s) => [s.report, s]));
const display = new Map((manifest.displayOnly ?? []).map((d) => [d.report, d]));
const listedHashes = new Map();
for (const s of manifest.sets) if (fs.existsSync(path.join(root, s.report))) listedHashes.set(md5(path.join(root, s.report)), s.id);
for (const rel of pixelReports()) {
  if (listed.has(rel)) continue;
  if (display.has(rel)) {
    if (!display.get(rel).reason) fail(rel, 'on the displayOnly list without a reason');
    continue;
  }
  if (listedHashes.has(md5(path.join(root, rel)))) continue; // byte-identical copy of a listed report
  fail(rel, 'a pixel proof report that is neither a capture set, a copy of one, nor on displayOnly (docs/trust/capture-sets.json)');
}
for (const [rel] of display)
  if (!fs.existsSync(path.join(root, rel))) fail(rel, 'displayOnly entry points at a report that does not exist');

/* 2. every set reproduces */
let screensChecked = 0;
for (const set of manifest.sets) {
  if (only.length && !only.includes(set.id)) continue;
  if (!fs.existsSync(path.join(root, set.report))) {
    fail(set.id, `report ${set.report} is missing`);
    continue;
  }
  const { report, byId } = recordedResults(root, set);
  const recordedWith = report.tool?.version ?? 'unknown';
  if (set.judgeVersion !== recordedWith)
    fail(set.id, `manifest names judge ${set.judgeVersion}, the report was recorded with ${recordedWith}`);
  const uncovered = set.uncovered ?? {};
  for (const id of Object.keys(uncovered)) if (!byId.has(id)) fail(set.id, `uncovered screen "${id}" is not in the report`);
  const screens = coveredScreens(root, set);
  for (const id of screens) {
    for (const which of ['original', 'native'])
      if (!fs.existsSync(capturePath(root, set, id, which))) fail(`${set.id}/${id}`, `capture ${which} is missing`);
  }
  for (const id of pick(screens, set.id)) {
    if (!fs.existsSync(capturePath(root, set, id, 'original')) || !fs.existsSync(capturePath(root, set, id, 'native'))) continue;
    const rec = byId.get(id).metrics;
    const now = rejudge(root, set, id);
    screensChecked++;
    const diffs = [];
    for (const k of ['inkMatch', 'contentMatch', 'rawMatch'])
      if (typeof rec[k] === 'number' && Math.abs(rec[k] - now[k]) > TOL) diffs.push(`${k} recorded ${rec[k]}, re-judged ${now[k]}`);
    if (rec.largestClusterPx !== now.largestClusterPx)
      diffs.push(`largest cluster recorded ${rec.largestClusterPx}, re-judged ${now.largestClusterPx}`);
    if (byId.get(id).status === 'pass' && !pixelPass(now)) diffs.push('recorded pass, but the pixel rule fails on the captures');
    if (diffs.length) fail(`${set.id}/${id}`, `${diffs.join('; ')} (recorded with ${recordedWith}, re-judged with ${toolVersion})`);
    else console.log(`ok   ${set.id}/${id}: ink ${now.inkMatch} cluster ${now.largestClusterPx} (recorded with ${recordedWith}, re-judged with ${toolVersion})`);
  }
  /* thumbnails */
  if (set.thumbnails) {
    for (const id of screens) {
      for (const which of ['original', 'native']) {
        const full = capturePath(root, set, id, which);
        const thumb = path.join(root, set.thumbnails, `${id}-${which}.png`);
        if (!fs.existsSync(thumb) || !fs.existsSync(full)) {
          fail(`${set.id}/${id}`, `thumbnail ${path.relative(root, thumb)} or its capture is missing`);
          continue;
        }
        const want = resize(readPng(full), THUMB_WIDTH);
        const got = readPng(thumb);
        if (want.width !== got.width || want.height !== got.height || Buffer.compare(want.data, got.data) !== 0)
          fail(`${set.id}/${id}`, `${path.relative(root, thumb)} is not the ${THUMB_WIDTH} px resize of ${path.relative(root, full)}`);
      }
    }
  }
}

/* 3. derived boards */
for (const d of manifest.derived ?? []) {
  const html = fs.existsSync(path.join(root, d.dir, 'index.html')) ? fs.readFileSync(path.join(root, d.dir, 'index.html'), 'utf8') : '';
  for (const [sub, setId] of Object.entries(d.images)) {
    const src = manifest.sets.find((s) => s.id === setId);
    if (!src) {
      fail(d.id, `source set ${setId} is not in the manifest`);
      continue;
    }
    for (const id of coveredScreens(root, src)) {
      for (const which of ['original', 'native']) {
        const a = path.join(root, d.dir, sub, `${id}-${which}.png`);
        const b = path.join(root, src.thumbnails, `${id}-${which}.png`);
        if (!fs.existsSync(a) || !fs.existsSync(b) || md5(a) !== md5(b))
          fail(d.id, `${path.relative(root, a)} is not byte-identical to ${path.relative(root, b)} (set ${setId})`);
      }
    }
    for (const [id, r] of recordedResults(root, src).byId)
      if (!html.includes(`${r.metrics.inkMatch}%`)) fail(d.id, `index.html does not show ${setId} ${id} ink ${r.metrics.inkMatch}%`);
  }
}

console.log(`\n${manifest.sets.length} sets, ${screensChecked} screens re-judged${sample ? ` (sample ${sample} per set, seed ${seed.slice(0, 8)})` : ' (all)'}, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
