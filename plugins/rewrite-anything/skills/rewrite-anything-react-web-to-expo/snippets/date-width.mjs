// How wide Chrome draws an <input type="date"> that has no width of its own, for a given font size, family and padding (form.12).
// Usage (from a built rewrite-anything checkout): CI=1 node packs/react-web-to-expo/snippets/date-width.mjs dist "13.5px Inter" "9px 12px" [border px]
// Prints the border-box width in CSS px (= dp). Measures Chrome itself on a blank page: no application and no capture is read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [distArg = 'dist', font = '16px sans-serif', padding = '0', border = '1'] = process.argv.slice(2);
const dist = path.resolve(distArg);
const { WebSession, PROFILES, serveStatic } = await import(path.join(dist, 'src/modes/app/drivers/web/capture.js'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'date-width-'));
const family = font.split(' ').slice(1).join(' ');
const google = /inter/i.test(family) ? '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap" rel="stylesheet">' : '';
fs.writeFileSync(
  path.join(dir, 'index.html'),
  `<!doctype html><head>${google}</head><body style="margin:0"><input id="d" type="date" style="font:${font};padding:${padding};border:${border}px solid #ccc"></body>`,
);
const srv = await serveStatic(dir);
const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
try {
  await s.goto(srv.url);
  await new Promise((r) => setTimeout(r, 1500));
  const w = await s.eval("document.getElementById('d').getBoundingClientRect().width");
  console.log(`${process.platform} ${font} padding ${padding} border ${border}: ${w} dp`);
} finally {
  await s.close();
  await srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
