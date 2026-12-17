#!/usr/bin/env node
// Seeded defects of a web-to-Expo sample (packs/react-web-to-expo/proof/<sample>/defects.json): a check that never fails proves
// nothing. The hosted run builds each defect into the port, captures the state it touches and leaves the files; scoring needs no device.
//
//   expo-defects.mjs list   <defects.json>                        one "id<TAB>state" per line
//   expo-defects.mjs apply  <defects.json> <port-dir> <id> <save> edits the port, keeps the original file in <save>
//   expo-defects.mjs revert <defects.json> <port-dir> <id> <save>
//   expo-defects.mjs flow   <flow.json> <state> <out.json>        the flow with that state only
//   expo-defects.mjs score  <defects.json> <run-dir> [--rwa cli.js] [--json out.json]
//        <run-dir>: web-a, web-b, native-a, native-b (the clean pair) and defects/<id>/<state>.*
//
// Caught = the judge reports a finding the clean pair does not have, of a kind the list expects, that names the element. A defect
// that was not captured is an error, not a catch. The clean pair must have no findings, otherwise there is nothing to tell apart.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [cmd, file, ...args] = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const byId = (id) => {
  const d = read(file).defects.find((x) => x.id === id);
  if (!d) throw new Error(`no defect ${id} in ${file}`);
  return d;
};

/** The text of the file with the defect in it. Throws when the place is not there: a defect that changes nothing is not a defect. */
export function plant(source, d) {
  const at = source.indexOf(d.find);
  if (at < 0) throw new Error(`${d.id}: the text to replace is not in ${d.file}`);
  return source.slice(0, at) + d.replace + source.slice(at + d.find.length);
}

/** Findings of `report` that the clean report does not have. */
export const added = (clean, findings) => {
  const seen = new Set(clean.map((f) => `${f.kind}|${f.message}`));
  return findings.filter((f) => !seen.has(`${f.kind}|${f.message}`));
};

export function judge(d, clean, state) {
  if (!state || state.notCaptured) return { result: 'error', findings: [] };
  const fresh = added(clean, state.findings);
  const re = new RegExp(d.element, 'i');
  const names = (f) => re.test([f.message, f.ref?.label, f.cand?.label].filter(Boolean).join(' '));
  const right = fresh.filter((f) => d.expect.includes(f.kind) && names(f));
  return { result: right.length ? 'caught' : fresh.length ? 'other finding only' : 'missed', findings: right.length ? right : fresh };
}

async function score() {
  const run = path.resolve(args[0]);
  const rwa = opt('--rwa') ?? path.join(root, 'dist/src/cli.js');
  const { PNG } = await import('pngjs');
  const dir = (d) => path.join(run, d);
  const compare = (port, state) => {
    const r = spawnSync(
      process.execPath,
      [rwa, 'web', 'compare', dir('web-a'), port, ...(state ? ['--state', state] : []), '--noise', `${dir('web-a')},${dir('web-b')}`, '--noise', `${dir('native-a')},${dir('native-b')}`, '--json'],
      { encoding: 'utf8', maxBuffer: 1 << 28 },
    );
    try {
      return JSON.parse(r.stdout).states;
    } catch {
      return {};
    }
  };
  // Pixels that differ between the clean port and the defect, below the status bar (it shows a clock). Any channel off by more than 2 counts: a
  // perceptual threshold called a lost dark card on a dark page 0 pixels.
  const visible = (id, state) => {
    const [a, b] = [path.join(dir('native-a'), `${state}.png`), path.join(dir('defects'), id, `${state}.png`)];
    if (!fs.existsSync(a) || !fs.existsSync(b)) return undefined;
    const [p, q] = [a, b].map((f) => PNG.sync.read(fs.readFileSync(f)));
    const skip = Math.round(read(path.join(dir('native-a'), `${state}.tree.json`)).contentTop * (p.width / 384)) * p.width * 4;
    let n = 0;
    for (let i = skip; i < p.data.length; i += 4)
      if ([0, 1, 2].some((c) => Math.abs(p.data[i + c] - q.data[i + c]) > 2)) n++;
    return n;
  };
  const clean = compare(dir('native-a'));
  const cleanFindings = Object.values(clean).reduce((n, s) => n + s.findings.length, 0);
  const list = read(file);
  const rows = list.defects.map((d) => {
    const state = compare(path.join(dir('defects'), d.id), d.state)[d.state];
    return { id: d.id, state: d.state, mistake: d.mistake, ...judge(d, clean[d.state]?.findings ?? [], state), px: visible(d.id, d.state) };
  });
  console.log(`Clean pair: ${cleanFindings} findings in ${Object.keys(clean).length} states.\n`);
  console.log('| Defect | State | The mistake | Result | First finding | Pixels that change |\n|---|---|---|---|---|---|');
  for (const r of rows)
    console.log(`| ${r.id} | ${r.state} | ${r.mistake} | ${r.result} | ${r.findings[0] ? `${r.findings[0].kind}: ${r.findings[0].message.replaceAll('|', '/')}` : '-'} | ${r.px ?? 'no capture'} |`);
  const n = (k) => rows.filter((r) => r.result === k).length;
  console.log(`\nCaught ${n('caught')} of ${rows.length}; other finding only ${n('other finding only')}; missed ${n('missed')}; not captured ${n('error')}.`);
  if (opt('--json')) fs.writeFileSync(opt('--json'), `${JSON.stringify({ sample: list.sample, cleanFindings, rows }, null, 2)}\n`);
  if (cleanFindings) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (cmd === 'list') for (const d of read(file).defects) console.log(`${d.id}\t${d.state}`);
  else if (cmd === 'apply' || cmd === 'revert') {
    const [port, id, save] = args;
    const d = byId(id);
    const at = path.join(port, d.file);
    if (cmd === 'apply') {
      fs.copyFileSync(at, save);
      fs.writeFileSync(at, plant(fs.readFileSync(at, 'utf8'), d));
    } else fs.copyFileSync(save, at);
  } else if (cmd === 'flow') {
    const flow = read(file);
    const states = flow.states.filter((s) => s.name === args[0]);
    if (!states.length) throw new Error(`no state ${args[0]} in ${file}`);
    fs.writeFileSync(args[1], JSON.stringify({ ...flow, states }));
  } else if (cmd === 'score') await score();
  else {
    console.error('usage: expo-defects.mjs list|apply|revert|flow|score ... (see the head of the file)');
    process.exitCode = 2;
  }
}
