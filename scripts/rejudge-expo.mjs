#!/usr/bin/env node
// Judges every recorded web-to-Expo sample again with the CURRENT checker and prints one row per state. No browser and no
// device: both sides are recordings. Run it before and after a change of the checker (docs/policies/judge-changes.md).
//
// Usage: node scripts/rejudge-expo.mjs [--origin recorded|measured] [--only <sample>] [--json <file>] [--rwa dist/src/cli.js]
//          [--run <folder>]
//   --origin measured (default)  where the raw dump and the uiautomator tree were kept (`raw/`), the frames of the port are placed
//                                with the current `calibrateOrigin`; the other recordings keep the origin they were placed with
//   --origin recorded            every recording as it was judged
//   --run <folder>               instead of the committed samples: a downloaded expo-dev-proof artifact (web-a, web-b, native-a,
//                                native-b). Only these hold screenshots; without them painted colours are not measured, and the
//                                samples read with uiautomator (text frames from the drawn ink) cannot be judged as they were
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  options: {
    origin: { type: 'string', default: 'measured' },
    only: { type: 'string' },
    json: { type: 'string' },
    run: { type: 'string' },
    rwa: { type: 'string', default: path.join(root, 'dist/src/cli.js') },
  },
});
const rwa = path.resolve(values.rwa);
const { calibrateOrigin, rnTreeToTree } = await import(
  pathToFileURL(path.join(path.dirname(rwa), 'modes/app/structural/adapters/rn-tree.js')).href
);
const P = path.join(root, 'packs/react-web-to-expo/proof');
/** web, port, [second web, second port] (noise pairs), and the raw native recordings when they were kept. */
const SAMPLES = values.run
  ? [[path.basename(values.run), ...['web-a', 'native-a', 'web-b', 'native-b'].map((d) => path.resolve(values.run, d))]]
  : [
  ['shiyi', 'shiyi-expo/captures/web', 'shiyi-expo/captures/android'],
  ['notes', 'notes-expo/captures/web', 'notes-expo/captures/android'],
  ['habit-tracker (uiautomator)', 'examples:habit-tracker/captures/web-a', 'examples:habit-tracker/captures/and-a', 'examples:habit-tracker/captures/web-b', 'examples:habit-tracker/captures/and-b'],
  ['habit-tracker (in-app tree)', 'examples:habit-tracker/captures/web-a', 'examples:habit-tracker/rn-tree/rn-a', 'examples:habit-tracker/captures/web-b', 'examples:habit-tracker/rn-tree/rn-b'],
  ['todomvc', 'examples:todomvc/captures/web-a', 'examples:todomvc/captures/and-a', 'examples:todomvc/captures/web-b', 'examples:todomvc/captures/and-b'],
  ['todomvc rerun', 'todomvc/rerun/web-a', 'todomvc/rerun/and-a', 'todomvc/rerun/web-b', 'todomvc/rerun/and-b'],
  ['gymlog', 'gymlog/run/web-a', 'gymlog/run/and-a', 'gymlog/run/web-b', 'gymlog/run/and-b'],
  ['gymlog hosted', 'examples:gymlog-hosted/web-a', 'examples:gymlog-hosted/native-a', 'examples:gymlog-hosted/web-b', 'examples:gymlog-hosted/native-b'],
  ['guarita-log', 'guarita-log/run/web-a', 'guarita-log/run/native-a', 'guarita-log/run/web-b', 'guarita-log/run/native-b'],
];
const at = (d) => (d.startsWith('examples:') ? path.join(root, 'examples/expo-trust', d.slice(9)) : path.resolve(P, d));
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-rejudge-'));

/** The port's folder, with its trees placed again by the current code where the raw recording is there. */
function placed(dir, keptRaw) {
  const raw = [keptRaw, path.join(dir, 'raw')].find((d) => d && fs.existsSync(d)) ?? dir;
  if (values.origin === 'recorded' || !fs.readdirSync(raw).some((f) => f.endsWith('.rn-dump.json'))) return { dir, how: 'as recorded' };
  const out = fs.mkdtempSync(path.join(tmp, 'port-'));
  fs.cpSync(dir, out, { recursive: true });
  for (const f of fs.readdirSync(raw).filter((x) => x.endsWith('.rn-dump.json'))) {
    const name = f.slice(0, -'.rn-dump.json'.length);
    const dump = read(path.join(raw, f));
    const uia = read(path.join(raw, `${name}.uia.tree.json`));
    const s = uia.viewport.scale;
    const origin = calibrateOrigin(dump, uia) ?? { x: -dump.root.x, y: -dump.root.y, samples: 0 };
    const tree = rnTreeToTree(dump, {
      scale: s,
      screen: { w: Math.round(uia.viewport.w * s), h: Math.round(uia.viewport.h * s) },
      statusBarDp: uia.contentTop,
      navBarDp: uia.viewport.h - uia.contentBottom,
      origin,
    });
    fs.writeFileSync(path.join(out, `${name}.tree.json`), JSON.stringify(tree));
  }
  return { dir: out, how: 'measured again' };
}

/** guarita-log keeps its raw files outside the pack (examples/expo-trust), the placed trees inside. */
const rawOf = (sample, run) =>
  sample === 'guarita-log' ? path.join(root, `examples/expo-trust/guarita-log/native-${run}/raw`) : undefined;

const all = {};
console.log('| Sample | State | Verdict | Matched | Worst position | Worst text size | Worst colour | Findings |');
console.log('|---|---|---|---|---|---|---|---|');
for (const [sample, ...dirs] of SAMPLES) {
  if (values.only && sample !== values.only) continue;
  const [web, port, web2, port2] = dirs.map(at);
  if (!fs.existsSync(web) || !fs.existsSync(port)) {
    console.error(`${sample}: no recording in the repository`);
    continue;
  }
  const a = placed(port, rawOf(sample, 'a')).dir;
  // a recording without its second captures (sample 1's screenshots) is judged without the noise runs
  const noise =
    web2 && fs.existsSync(web2) && port2 && fs.existsSync(port2)
      ? ['--noise', `${web},${web2}`, '--noise', `${a},${placed(port2, rawOf(sample, 'b')).dir}`]
      : [];
  // the report goes to a file: a large report on stdout is cut short when the CLI exits before the pipe is drained
  const report = path.join(tmp, `${sample.replace(/[^a-z0-9]+/gi, '-')}.json`);
  const r = spawnSync(process.execPath, [rwa, 'web', 'compare', web, a, ...noise, '--out', report], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  let states;
  try {
    ({ states } = read(report));
  } catch {
    console.error(`${sample}: no report (${r.stderr.trim()})`);
    process.exitCode = 1;
    continue;
  }
  all[sample] = states;
  for (const [n, s] of Object.entries(states)) {
    const kinds = {};
    for (const f of s.findings) kinds[f.kind] = (kinds[f.kind] ?? 0) + 1;
    const list = Object.entries(kinds).map(([k, c]) => `${k} ${c}`);
    console.log(
      `| ${sample} | ${n} | ${s.verdict.toUpperCase()} | ${s.counts.matched}/${s.counts.ref} | ${s.worst.position.toFixed(1)} dp | ${Math.round(s.worst.textSize * 100)} % | ${s.worst.color.toFixed(0)} | ${list.join(', ') || '-'} |`,
    );
  }
}
if (values.json) fs.writeFileSync(values.json, `${JSON.stringify(all, null, 2)}\n`);
fs.rmSync(tmp, { recursive: true, force: true });
