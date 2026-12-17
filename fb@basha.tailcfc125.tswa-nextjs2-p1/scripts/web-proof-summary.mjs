#!/usr/bin/env node
// Summarise a web-to-web proof run: node scripts/web-proof-summary.mjs <out-dir> [--markdown] [--allow-fail]
// <out-dir>/<device>/{structural.json,pixel.json,pixel-tolerant.json,pixel-noise-*.json} as written by a pair's gate.sh.
// Exit 1 when any state failed in either mode, unless --allow-fail (the table is the product, the exit code is the gate).
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const md = args.includes('--markdown');
const allowFail = args.includes('--allow-fail');
if (!dir) {
  console.error('usage: web-proof-summary.mjs <out-dir> [--markdown] [--allow-fail]');
  process.exit(2);
}
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : undefined);
const devices = fs.readdirSync(dir).filter((d) => fs.statSync(path.join(dir, d)).isDirectory());
let failed = 0;
const lines = [];
for (const device of devices) {
  const s = readJson(path.join(dir, device, 'structural.json'));
  const p = readJson(path.join(dir, device, 'pixel.json'));
  const pt = readJson(path.join(dir, device, 'pixel-tolerant.json'));
  if (!s && !p) continue;
  const con = readJson(path.join(dir, device, 'console.json'));
  const noJs = readJson(path.join(dir, device, 'no-js.json'));
  const more = [...(con ? ['Console'] : []), ...(noJs ? ['Without JavaScript'] : [])];
  const names = [...new Set([...Object.keys(s?.states ?? {}), ...Object.keys(p?.states ?? {})])];
  lines.push(md ? `\n### ${device}\n` : `\n${device}`);
  lines.push(md ? '| State | Structure | Pixels (budget) | Ink match | Diff px | Largest cluster px2 | Pixels, default thresholds |' + more.map((m) => ` ${m} |`).join('') + `\n|${'---|'.repeat(7 + more.length)}` : ['state | structure | pixels | ink | diff px | cluster | default thresholds', ...more.map((m) => m.toLowerCase())].join(' | '));
  for (const n of names) {
    const sv = s?.states?.[n]?.verdict ?? '-';
    const pv = p?.states?.[n]?.verdict ?? '-';
    const px = p?.states?.[n]?.pixel;
    const extra = [...(con ? [con.states[n]?.verdict ?? 'fail'] : []), ...(noJs ? [noJs.states[n]?.verdict ?? '-'] : [])];
    if (sv === 'fail' || pv === 'fail' || extra.includes('fail')) failed++;
    const row = [n, sv.toUpperCase(), pv.toUpperCase(), px ? `${px.inkMatch}%` : '-', px?.diffPx ?? '-', px?.largestClusterPx ?? '-', (pt?.states?.[n]?.verdict ?? '-').toUpperCase(), ...extra.map((x) => x.toUpperCase())];
    lines.push(md ? `| ${row.join(' | ')} |` : row.join(' | '));
  }
}
lines.push(md ? `\n${failed === 0 ? 'Every state passes (the last column is the same pixel check under the default thresholds, informational).' : `${failed} state(s) fail in at least one mode.`}` : `\n${failed} failing state(s)`);
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY && md) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
process.exit(failed > 0 && !allowFail ? 1 : 0);
