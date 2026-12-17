#!/usr/bin/env node
// Usage: CI=1 node scripts/trust/chrome-radius.mjs <built dist>
// Chrome: is a corner radius above half the shorter side drawn the same as exactly half? Pixel diff of the same box at several radii.
import fs from 'node:fs';
import path from 'node:path';
const dist = process.argv[2];
const { WebSession, PROFILES, serveStatic } = await import(path.join(dist, 'src/modes/app/drivers/web/capture.js'));
const { PNG } = await import('pngjs');
const radii = ['12px', '9999px', '33554400px', 'calc(infinity * 1px)', '10px'];
const out = {};
for (const r of radii) {
  const dir = fs.mkdtempSync('/tmp/rad-');
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><body style="margin:0;background:#fff"><div style="margin:20px;width:60px;height:24px;background:#4f39f6;border-radius:${r}"></div></body>`);
  const srv = await serveStatic(dir);
  const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
  await s.goto(srv.url);
  const f = path.join(dir, 's.png');
  await s.screenshot(f);
  await s.close(); await srv.close();
  out[r] = PNG.sync.read(fs.readFileSync(f)).data;
}
const base = out['12px'];
for (const r of radii) {
  let diff = 0;
  for (let i = 0; i < base.length; i++) if (base[i] !== out[r][i]) diff++;
  console.log(`radius ${r} on a 60 x 24 box: ${diff} bytes differ from 12px (= half the height)`);
}
