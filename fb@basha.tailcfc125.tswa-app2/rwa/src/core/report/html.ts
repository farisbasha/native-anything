import fs from 'node:fs';
import path from 'node:path';

import type { NativeAnyConfig } from '../config.js';
import { loadRuns, type RunRecord, runDir } from '../records.js';
import type { Status } from '../scoring.js';
import { run, which } from '../util/exec.js';
import { step, warn } from '../util/log.js';
import { readPng, resize, writePng } from '../util/png.js';
import { boardFrame, diffOverlay, type PanelInput } from './compose.js';

export interface ReportOutput {
  html: string;
  gif?: string;
  json: string;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

const STATUS_LABEL: Record<Status, string> = {
  pass: 'At parity',
  candidate: 'Pixels pass, frames not checked',
  close: 'Close',
  fail: 'Not yet',
};

/** Inline SVG sparkline of the ink score per iteration, with the pass line. */
function sparkline(runs: RunRecord[], threshold: number): string {
  const w = 220;
  const h = 44;
  const min = Math.min(90, ...runs.map((r) => r.pixel.inkMatch));
  const y = (v: number) => h - 4 - ((v - min) / (100 - min)) * (h - 8);
  const x = (i: number) => (runs.length === 1 ? w / 2 : 4 + (i / (runs.length - 1)) * (w - 8));
  const pts = runs.map((r, i) => `${x(i).toFixed(1)},${y(r.pixel.inkMatch).toFixed(1)}`).join(' ');
  const dots = runs
    .map(
      (r, i) =>
        `<circle cx="${x(i).toFixed(1)}" cy="${y(r.pixel.inkMatch).toFixed(1)}" r="3" class="s-${r.status}"><title>#${r.iteration}: ${r.pixel.inkMatch}% (${r.status})</title></circle>`,
    )
    .join('');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="ink match per iteration">
<line x1="0" x2="${w}" y1="${y(threshold).toFixed(1)}" y2="${y(threshold).toFixed(1)}" class="thr"/>
<polyline points="${pts}" class="line"/>${dots}</svg>`;
}

function copyScaled(src: string, dst: string, width = 393): void {
  writePng(dst, resize(readPng(src), width));
}

/** Writes report/index.html (+ images, board.json) and report/parity.gif. */
export async function writeReport(cfg: NativeAnyConfig, opts: { gif: boolean }): Promise<ReportOutput> {
  const out = path.join(cfg.outDir, 'report');
  const img = path.join(out, 'img');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(img, { recursive: true });
  const all = loadRuns(cfg);
  const t = cfg.thresholds;
  const nativeName = cfg.platform === 'android' ? 'Jetpack Compose' : 'SwiftUI';

  const cards: string[] = [];
  const summary: Array<Record<string, unknown>> = [];
  for (const screen of cfg.screens) {
    const runs = all.get(screen.name) ?? [];
    if (runs.length === 0) {
      cards.push(
        `<section class="card s-none"><header><h2>${esc(screen.name)}</h2><code>${esc(screen.route)}</code><span class="badge">Not run</span></header></section>`,
      );
      summary.push({ screen: screen.name, route: screen.route, status: 'not-run' });
      continue;
    }
    const first = runs[0];
    const last = runs[runs.length - 1];
    const lastDir = runDir(cfg, screen.name, last.iteration);
    const firstDir = runDir(cfg, screen.name, first.iteration);
    const n = screen.name;
    copyScaled(path.join(lastDir, 'original.png'), path.join(img, `${n}-original.png`));
    copyScaled(path.join(lastDir, 'native.png'), path.join(img, `${n}-native.png`));
    writePng(
      path.join(img, `${n}-diff.png`),
      resize(diffOverlay(path.join(lastDir, 'native.png'), path.join(lastDir, 'diff.png')), 393),
    );
    writePng(
      path.join(img, `${n}-first-diff.png`),
      resize(diffOverlay(path.join(firstDir, 'native.png'), path.join(firstDir, 'diff.png')), 393),
    );
    const f = last.frames;
    const frameText = f
      ? `${f.withinPt + f.textBox}/${f.rnElements} elements pass (${f.withinPt} within ${t.framePt} pt, ${f.textBox} by the text-box rule)${f.missing ? `, ${f.missing} missing` : ''}`
      : 'element frames not checked';
    summary.push({
      screen: n,
      route: screen.route,
      status: last.status,
      iterations: runs.length,
      firstInk: first.pixel.inkMatch,
      ink: last.pixel.inkMatch,
      content: last.pixel.contentMatch,
      raw: last.pixel.rawMatch,
      largestClusterPx: last.pixel.largestClusterPx,
      frames: f,
      referenceDay: last.referenceDay,
      at: last.at,
      note: screen.note,
    });
    cards.push(`<section class="card s-${last.status}">
<header><h2>${esc(n)}</h2><code>${esc(screen.route)}</code><span class="badge">${STATUS_LABEL[last.status]}</span></header>
${screen.note ? `<p class="note">${esc(screen.note)}</p>` : ''}
<div class="trip">
<figure><img src="img/${n}-original.png" alt="${esc(n)}: original React Native screen" loading="lazy"><figcaption>React Native (original)</figcaption></figure>
<figure><img src="img/${n}-native.png" alt="${esc(n)}: ${nativeName} port" loading="lazy"><figcaption>${nativeName} (port)</figcaption></figure>
<figure class="flip"><img src="img/${n}-diff.png" alt="${esc(n)}: differences in red, latest iteration" loading="lazy"><img class="before" src="img/${n}-first-diff.png" alt="${esc(n)}: differences in red, first iteration" loading="lazy"><figcaption>Diff (red = counted). Hover: iteration #${first.iteration}</figcaption></figure>
</div>
<dl class="nums">
<div><dt>Ink match</dt><dd><b>${last.pixel.inkMatch}%</b> <small>(pass &ge; ${t.inkMatch}%, first run ${first.pixel.inkMatch}%)</small></dd></div>
<div><dt>Elements</dt><dd>${esc(frameText)}</dd></div>
<div><dt>Largest diff cluster</dt><dd>${last.pixel.largestClusterPx} px&sup2; <small>(max ${t.maxClusterPx})</small></dd></div>
<div><dt>Content / raw</dt><dd>${last.pixel.contentMatch}% / ${last.pixel.rawMatch}%</dd></div>
<div><dt>Iterations</dt><dd>${runs.length} ${sparkline(runs, t.inkMatch)}</dd></div>
</dl>
${last.reasons.length ? `<ul class="reasons">${last.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
</section>`);
  }

  const done = summary.filter((s) => s.status === 'pass').length;
  const generated = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.title)}: parity board</title>
<style>
:root{--ink:#18181f;--muted:#6e7079;--bg:#f7f7f9;--card:#fff;--line:#e4e4ea;--pass:#22a05a;--close:#d69614;--fail:#dc3c3c}
@media (prefers-color-scheme:dark){:root{--ink:#ececf1;--muted:#9a9ca6;--bg:#111114;--card:#1b1b20;--line:#2c2c33}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink)}
main{max-width:1240px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:28px;margin:0 0 4px}.sub{color:var(--muted);margin:0 0 20px}
.total{display:inline-block;font-weight:700;padding:4px 12px;border-radius:999px;background:var(--line)}.total.all{background:var(--pass);color:#fff}
.card{background:var(--card);border:1px solid var(--line);border-left:6px solid var(--muted);border-radius:14px;padding:18px 20px;margin:18px 0}
.card.s-pass{border-left-color:var(--pass)}.card.s-close,.card.s-candidate{border-left-color:var(--close)}.card.s-fail{border-left-color:var(--fail)}
header{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap}h2{margin:0;font-size:20px}code{color:var(--muted)}
.badge{margin-left:auto;font-weight:700;font-size:13px;padding:3px 10px;border-radius:999px;background:var(--line)}
.s-pass .badge{background:var(--pass);color:#fff}.s-close .badge,.s-candidate .badge{background:var(--close);color:#fff}.s-fail .badge{background:var(--fail);color:#fff}
.note{color:var(--muted);margin:6px 0 0}
.trip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:14px 0}
figure{margin:0;position:relative}figure img{width:100%;display:block;border-radius:10px;border:1px solid var(--line)}
figcaption{font-size:12px;color:var(--muted);margin-top:4px}
.flip .before{position:absolute;top:0;left:0;opacity:0;transition:opacity .2s}.flip:hover .before{opacity:1}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 18px;margin:0}
.nums dt{font-size:12px;color:var(--muted)}.nums dd{margin:0}.nums small{color:var(--muted)}
.spark{display:block;margin-top:4px}.spark .line{fill:none;stroke:var(--muted);stroke-width:1.5}.spark .thr{stroke:var(--pass);stroke-dasharray:3 3}
.spark .s-pass{fill:var(--pass)}.spark .s-close,.spark .s-candidate{fill:var(--close)}.spark .s-fail{fill:var(--fail)}
.reasons{color:var(--muted);font-size:13px;margin:10px 0 0;padding-left:18px}
footer{color:var(--muted);font-size:13px;margin-top:28px}
@media (max-width:720px){.trip{grid-template-columns:1fr}}
</style></head><body><main>
<h1>${esc(cfg.title)}</h1>
<p class="sub"><span class="total${done === cfg.screens.length ? ' all' : ''}">${done}/${cfg.screens.length} screens at parity</span>
&nbsp; ${cfg.platform === 'android' ? 'Android device' : 'iOS simulator'}, ${cfg.appearance} mode, status bar and ${cfg.platform === 'android' ? 'navigation bar' : 'home indicator'} masked. Generated ${generated} UTC.</p>
${cards.join('\n')}
<footer>
<p><b>Pass</b> = ink match &ge; ${t.inkMatch}% (pixels that are not a flat surface colour: ${Array.isArray(cfg.flats) ? cfg.flats.map(esc).join(', ') : 'auto'}),
no solid diff cluster over ${t.maxClusterPx} px&sup2;, and every labelled React Native element found in the ${nativeName} accessibility tree within ${t.framePt} pt.
<b>Close</b> = ink &ge; ${t.closeInkMatch}%. Raw % is shown for reference only (a white background inflates it).</p>
<p>Made with <a href="https://github.com/farisbasha/native-anything">native-anything</a>.</p>
</footer></main></body></html>
`;
  const htmlFile = path.join(out, 'index.html');
  fs.writeFileSync(htmlFile, html);
  const jsonFile = path.join(out, 'board.json');
  fs.writeFileSync(
    jsonFile,
    `${JSON.stringify({ title: cfg.title, thresholds: t, flats: cfg.flats, generated, screens: summary }, null, 2)}\n`,
  );

  let gif: string | undefined;
  if (opts.gif) gif = await writeGif(cfg, all, out);
  return { html: htmlFile, gif, json: jsonFile };
}

/**
 * parity.gif: every screen side by side, stepping through the iterations (each screen shows
 * its own iteration k, or its last one), so the board flips from red to green.
 */
async function writeGif(
  cfg: NativeAnyConfig,
  all: Map<string, RunRecord[]>,
  out: string,
): Promise<string | undefined> {
  if (!(await which('ffmpeg'))) {
    warn('ffmpeg not found: skipping parity.gif');
    return undefined;
  }
  const screens = cfg.screens.filter((s) => (all.get(s.name) ?? []).length > 0);
  if (screens.length === 0) return undefined;
  const steps = Math.max(...screens.map((s) => all.get(s.name)!.length));
  const framesDir = path.join(out, '.frames');
  fs.mkdirSync(framesDir, { recursive: true });
  const cache = new Map<string, PanelInput['image']>();
  const panelFor = (name: string, r: RunRecord) => {
    const key = `${name}/${r.iteration}`;
    if (!cache.has(key)) {
      const dir = runDir(cfg, name, r.iteration);
      cache.set(key, resize(diffOverlay(path.join(dir, 'native.png'), path.join(dir, 'diff.png'), 1), 432));
    }
    return cache.get(key)!;
  };
  step(`rendering ${steps} GIF frames`);
  const list: string[] = [];
  let prevKey = '';
  for (let k = 0; k < steps; k++) {
    const panels = screens.map((s) => {
      const runs = all.get(s.name)!;
      const r = runs[Math.min(k, runs.length - 1)];
      return {
        name: s.name,
        status: r.status,
        ink: r.pixel.inkMatch,
        iteration: r.iteration,
        image: panelFor(s.name, r),
      };
    });
    const key = panels.map((p) => `${p.name}${p.iteration}`).join('|');
    if (key === prevKey) continue;
    prevKey = key;
    const file = path.join(framesDir, `f${String(k).padStart(3, '0')}.png`);
    writePng(file, boardFrame(cfg.title, panels));
    list.push(file);
  }
  const concat = list
    .map((f, i) => `file '${f}'\nduration ${i === 0 ? 1.6 : i === list.length - 1 ? 3.5 : 0.9}`)
    .concat(`file '${list[list.length - 1]}'`)
    .join('\n');
  const listFile = path.join(framesDir, 'list.txt');
  fs.writeFileSync(listFile, concat);
  const gif = path.join(out, 'parity.gif');
  const r = await run('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listFile,
    '-vf',
    'split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none',
    '-loop',
    '0',
    gif,
  ]);
  fs.rmSync(framesDir, { recursive: true, force: true });
  if (r.code !== 0) {
    warn(`ffmpeg failed: ${r.stderr.slice(-400)}`);
    return undefined;
  }
  return gif;
}
