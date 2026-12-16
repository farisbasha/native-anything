// Dumps the demo data the web original generates under the capture determinism (frozen clock, seeded random) so the port can load
// the same data: node dump-seed.mjs <built-app-dir-or-url> <out.json>   (run with CHROME_BIN set, like `rwa web capture`)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.RWA_DIST ?? fileURLToPath(new URL('../../../../../dist', import.meta.url));
const cap = await import(pathToFileURL(path.join(dist, 'src/modes/app/drivers/web/capture.js')).href);
const [, , target, out] = process.argv;
const served = /^https?:\/\//.test(target) ? null : await cap.serveStatic(target);
const base = (served?.url ?? target).replace(/\/$/, '');
const s = await cap.WebSession.open({ profile: cap.PROFILES['galaxy-a22-5g'] });
try {
  await s.goto(`${base}/`);
  await new Promise((r) => setTimeout(r, 1500));
  const dump = await s.eval(`JSON.stringify({habits: JSON.parse(localStorage.getItem('habit-tracker-habits')), logs: JSON.parse(localStorage.getItem('habit-tracker-logs')), keys: Object.keys(localStorage)})`);
  fs.writeFileSync(out, `${JSON.stringify(JSON.parse(dump))}\n`);
  console.log('wrote', out, dump.length, 'bytes');
} finally {
  await s.close();
  await served?.close();
}
