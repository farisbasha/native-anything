// How wide Chrome draws a <select> whose width comes from its options: widest option text + padding + border + X. Prints X per case.
// Usage (from a built rewrite-anything checkout): CI=1 node select-width.mjs <dist>   (CI=1: Chrome without its sandbox, as on CI)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const { WebSession, PROFILES, serveStatic } = await import(path.join(dist, 'src/modes/app/drivers/web/capture.js'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'select-width-'));
// [font size, horizontal padding, options]
const cases = [
  ['14px', '12px', ['All Projects', 'Website Redesign', 'Q1 Marketing Campaign']],
  ['14px', '12px', ['All Status', 'To Do', 'In Progress', 'In Review', 'Done']],
  ['14px', '12px', ['A']],
  ['16px', '8px', ['Short', 'A much longer option text here']],
  ['12px', '0px', ['x', 'yy']],
];
let html = '<!doctype html><body style="margin:0;font-family:sans-serif">';
cases.forEach(([size, pad, opts], i) => {
  html += `<div style="display:flex;gap:8px"><select id="s${i}" style="font:inherit;font-size:${size};padding:8px ${pad};border:1px solid #ccc;width:auto">${opts.map((o) => `<option>${o}</option>`).join('')}</select></div>`;
  for (const o of opts) html += `<span class="m${i}" style="font-size:${size};white-space:pre">${o}</span><br>`;
});
fs.writeFileSync(path.join(dir, 'index.html'), `${html}</body>`);
const srv = await serveStatic(dir);
const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
try {
  await s.goto(srv.url);
  const pads = JSON.stringify(cases.map((c) => c[1]));
  const rows = await s.eval(`JSON.stringify(${pads}.map((pad, i) => {
    const w = document.getElementById('s' + i).getBoundingClientRect().width;
    const text = Math.max(...[...document.querySelectorAll('.m' + i)].map((e) => e.getBoundingClientRect().width));
    return { select: w, widestText: text, padding: parseFloat(pad) * 2, border: 2, rest: +(w - Math.ceil(text) - parseFloat(pad) * 2 - 2).toFixed(2) };
  }))`);
  console.log(`${process.platform} ${await s.eval('navigator.userAgent')}`);
  for (const r of JSON.parse(rows)) console.log(JSON.stringify(r));
} finally {
  await s.close();
  await srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
