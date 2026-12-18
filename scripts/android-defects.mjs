#!/usr/bin/env node
// Planted defects of an Android app-mode proof (<config dir>/defects.json): a check that never fails proves nothing.
// The hosted run (android-proof.yml, input `defects`) builds the port once per defect with `RWA_DEFECT=<id>`, proves only the screen
// the defect touches and keeps that run's result.json in <out>/defects/<id>/. Scoring needs no device.
//
//   android-defects.mjs list  <defects.json>                         one "id<TAB>screen" per line
//   android-defects.mjs score <defects.json> <out> [--scale px-per-dp] [--json file] [--md file]
//
// defects.json: { "defects": [ { "id", "screen", "what", "element"?: regex, "region"?: [x, y, w, h] in dp } ] }
// Caught = the screen does not pass AND the failure points at the defect: a reason names the element (regex), or a solid diff
// cluster overlaps the region (both captures are full screens, so dp are measured from the top-left of the screen).
// A defect whose run is missing, or whose capture showed another app (the app was not in front: it crashed, was not installed or
// never reached the screen), is an error, never a catch. Fixed before any defect is run; never loosened after.
import fs from 'node:fs';
import path from 'node:path';

/** @returns {'caught'|'other finding only'|'missed'|'error'} plus the evidence */
export function judgeDefect(d, rec, scale) {
  if (!rec) return { result: 'error', why: 'no run for this defect' };
  // run-android.ts puts notInFrontReason() first when either capture showed another app: its pixels compare the wrong app
  const away = (rec.reasons ?? []).find((r) => /was not in front when its frame was taken/.test(r));
  if (away) return { result: 'error', why: `not judged: ${away}` };
  if (rec.status === 'pass') return { result: 'missed', why: `${rec.screen} passed (ink ${rec.pixel?.inkMatch}%)` };
  const why = [];
  if (d.element) {
    const re = new RegExp(d.element, 'i');
    for (const r of rec.reasons ?? []) if (re.test(r)) why.push(r);
  }
  if (d.region) {
    const [x, y, w, h] = d.region;
    for (const c of rec.pixel?.clusters ?? []) {
      const cx = c.x / scale, cy = c.y / scale, cw = c.w / scale, ch = c.h / scale;
      if (cx < x + w && cx + cw > x && cy < y + h && cy + ch > y)
        why.push(`diff cluster ${c.pixels} px² at ${cx.toFixed(0)},${cy.toFixed(0)} ${cw.toFixed(0)}x${ch.toFixed(0)} dp`);
    }
  }
  return why.length
    ? { result: 'caught', why: why.slice(0, 3).join('; ') }
    : { result: 'other finding only', why: (rec.reasons ?? []).slice(0, 2).join('; ') || rec.status };
}

function main() {
  const [cmd, file, out, ...rest] = process.argv.slice(2);
  const opt = (n) => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : undefined);
  const list = JSON.parse(fs.readFileSync(file, 'utf8')).defects;
  if (cmd === 'list') {
    for (const d of list) console.log(`${d.id}\t${d.screen}`);
    return;
  }
  if (cmd !== 'score' || !out) {
    console.error('usage: android-defects.mjs list <defects.json> | score <defects.json> <out> [--scale n] [--json f] [--md f]');
    process.exit(2);
  }
  const scale = Number(opt('--scale') ?? 2.625);
  const rows = list.map((d) => {
    const f = path.join(out, 'defects', d.id, 'result.json');
    // A defect on a screen the run does not cover is reported as not run (never caught, never missed); the runner writes the reason.
    const skip = path.join(out, 'defects', d.id, 'not-run.txt');
    if (fs.existsSync(skip)) return { ...d, result: 'not run', why: fs.readFileSync(skip, 'utf8').trim(), ink: null, status: null };
    // A defect build whose APK content equals the faithful build did not take the defect: an error, never caught or missed.
    const notBuilt = path.join(out, 'defects', d.id, 'not-built.txt');
    if (fs.existsSync(notBuilt))
      return { ...d, result: 'error', why: `defect not in the build: ${fs.readFileSync(notBuilt, 'utf8').trim()}`, ink: null, status: null };
    const rec = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
    return { ...d, ...judgeDefect(d, rec, scale), ink: rec?.pixel?.inkMatch ?? null, status: rec?.status ?? null };
  });
  const caught = rows.filter((r) => r.result === 'caught').length;
  const md = [
    `| Defect | Screen | What | Result | Ink | Evidence |`,
    `|---|---|---|---|---|---|`,
    ...rows.map((r) => `| ${r.id} | ${r.screen} | ${r.what} | ${r.result} | ${r.ink ?? '-'} | ${(r.why ?? '').replaceAll('|', '/')} |`),
    '',
    `**${caught} of ${rows.filter((r) => r.result !== 'not run').length} caught**${rows.some((r) => r.result === 'not run') ? ` (${rows.filter((r) => r.result === 'not run').length} not run: their screen is not in this proof)` : ''}.`,
  ].join('\n');
  console.log(md);
  if (opt('--json')) fs.writeFileSync(opt('--json'), `${JSON.stringify({ caught, total: rows.filter((r) => r.result !== 'not run').length, notRun: rows.filter((r) => r.result === 'not run').length, rows }, null, 2)}\n`);
  if (opt('--md')) fs.writeFileSync(opt('--md'), `${md}\n`);
  if (rows.some((r) => r.result === 'error')) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
