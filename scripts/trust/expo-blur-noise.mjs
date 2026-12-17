#!/usr/bin/env node
// Usage: node scripts/trust/expo-blur-noise.mjs <built dist> <expo-dev-proof artifact folder with web-a and web-b (trees + screenshots)>
// The original captured twice (web-a, web-b): do colours sampled from the screenshot vary under a blurring backdrop?
import fs from 'node:fs';
import path from 'node:path';
const dist = process.argv[2], run = process.argv[3];
const { sampleStyles } = await import(path.join(dist, 'src/modes/app/structural/sample.js'));
const { deltaE } = await import(path.join(dist, 'src/modes/app/structural/compare.js'));
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
let all = 0, maxd = 0, over = 0;
for (const f of fs.readdirSync(path.join(run, 'web-a')).filter((x) => x.endsWith('.tree.json'))) {
  const st = f.slice(0, -'.tree.json'.length);
  const A = sampleStyles(read(path.join(run, 'web-a', f)), path.join(run, 'web-a', `${st}.png`));
  const B = sampleStyles(read(path.join(run, 'web-b', f)), path.join(run, 'web-b', `${st}.png`));
  const bi = new Map(B.items.map((i) => [i.id, i]));
  let n = 0, m = 0, under = 0;
  for (const a of A.items) {
    const b = bi.get(a.id);
    if (!b || !a.style || !b.style) continue;
    for (const k of ['fg', 'bg']) {
      if (!a.style[k] || !b.style[k]) continue;
      const d = deltaE(a.style[k], b.style[k]);
      if (a.underBackdrop) { under++; all++; maxd = Math.max(maxd, d); if (d > 2.3) over++; }
      n++; m = Math.max(m, d);
    }
  }
  console.log(`${st}: sampled colours ${n}, max dE web-a vs web-b ${m.toFixed(2)}; under a blurring backdrop ${under}`);
}
console.log(`under a blurring backdrop: ${all} colours, max dE ${maxd.toFixed(2)}, above 2.3: ${over}`);
