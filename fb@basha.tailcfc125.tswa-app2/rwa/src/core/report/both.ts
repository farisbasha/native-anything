import fs from 'node:fs';
import path from 'node:path';

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

interface BoardScreen {
  screen: string;
  route: string;
  status: string;
  iterations?: number;
  firstInk?: number;
  ink?: number;
  largestClusterPx?: number;
  frames?: {
    rnElements: number;
    withinPt: number;
    textBox: number;
    missing: number;
  } | null;
  note?: string;
}

interface Board {
  title: string;
  thresholds: { inkMatch: number; maxClusterPx: number; framePt: number };
  screens: BoardScreen[];
}

export interface Side {
  /** Folder with board.json and img/ (the `report` folder `rwa report` writes, or a committed copy). */
  dir: string;
  platform: 'iOS' | 'Android';
  nativeName: string;
  device: string;
}

const STATUS: Record<string, string> = {
  pass: 'PASS',
  candidate: 'Pixels pass',
  close: 'Close',
  fail: 'Not yet',
};

function load(side: Side): Board {
  const f = path.join(side.dir, 'board.json');
  if (!fs.existsSync(f)) throw new Error(`no board.json in ${side.dir} (run \`rwa report\` first)`);
  return JSON.parse(fs.readFileSync(f, 'utf8')) as Board;
}

function copyImg(side: Side, out: string, tag: string): void {
  const dst = path.join(out, 'img', tag);
  fs.mkdirSync(dst, { recursive: true });
  const src = path.join(side.dir, 'img');
  for (const f of fs.readdirSync(src)) {
    if (/-(original|native)\.png$/.test(f)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  }
}

function frameText(s: BoardScreen): string {
  const f = s.frames;
  if (!f) return 'elements not checked';
  return `${f.withinPt + f.textBox}/${f.rnElements} elements${f.missing ? `, ${f.missing} missing` : ''}`;
}

/**
 * The both-natives board: one Expo app, ported to SwiftUI and to Jetpack Compose, every port
 * measured on its own platform against the original running there. Reads two boards (iOS and
 * Android), writes a self-contained `index.html` + `img/` into `out`.
 */
export function writeBothBoard(
  title: string,
  ios: Side,
  android: Side,
  out: string,
): { html: string; screens: number } {
  const a = load(ios);
  const b = load(android);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  copyImg(ios, out, 'ios');
  copyImg(android, out, 'android');
  const names = a.screens.map((s) => s.screen).filter((n) => b.screens.some((s) => s.screen === n));
  const by = (bd: Board, n: string) => bd.screens.find((s) => s.screen === n)!;
  const panel = (side: Side, tag: string, s: BoardScreen) => `<div class="side s-${s.status}">
<h3>${side.platform} <small>${esc(side.device)}</small><span class="badge">${STATUS[s.status] ?? s.status}</span></h3>
<div class="pair">
<figure><img src="img/${tag}/${s.screen}-original.png" alt="${esc(s.screen)}: React Native on ${side.platform}" loading="lazy"><figcaption>React Native</figcaption></figure>
<figure><img src="img/${tag}/${s.screen}-native.png" alt="${esc(s.screen)}: ${side.nativeName} on ${side.platform}" loading="lazy"><figcaption>${side.nativeName}</figcaption></figure>
</div>
<p class="num"><b>${s.ink ?? '?'}%</b> ink (first run ${s.firstInk ?? '?'}%, ${s.iterations ?? '?'} runs) &middot; ${esc(frameText(s))} &middot; largest cluster ${s.largestClusterPx ?? '?'} px&sup2;</p>
</div>`;
  const cards = names.map((n) => {
    const sa = by(a, n);
    const sb = by(b, n);
    return `<section class="card"><header><h2>${esc(n)}</h2><code>${esc(sa.route)}</code></header>
${sa.note ? `<p class="note">${esc(sa.note)}</p>` : ''}
<div class="cols">${panel(ios, 'ios', sa)}${panel(android, 'android', sb)}</div></section>`;
  });
  const pass = (bd: Board) => names.filter((n) => by(bd, n).status === 'pass').length;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--ink:#18181f;--muted:#6e7079;--bg:#f7f7f9;--card:#fff;--line:#e4e4ea;--pass:#22a05a;--close:#d69614;--fail:#dc3c3c}
@media (prefers-color-scheme:dark){:root{--ink:#ececf1;--muted:#9a9ca6;--bg:#111114;--card:#1b1b20;--line:#2c2c33}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink)}
main{max-width:1280px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:28px;margin:0 0 4px}.sub{color:var(--muted);margin:0 0 20px}
.tot{display:inline-block;font-weight:700;padding:4px 12px;border-radius:999px;background:var(--line);margin-right:8px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin:18px 0}
header{display:flex;gap:12px;align-items:baseline}h2{margin:0;font-size:20px}code{color:var(--muted)}
.note{color:var(--muted);margin:6px 0 0}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:12px}
.side{border-left:6px solid var(--muted);padding-left:12px}.side.s-pass{border-left-color:var(--pass)}.side.s-close,.side.s-candidate{border-left-color:var(--close)}.side.s-fail{border-left-color:var(--fail)}
h3{margin:0 0 8px;font-size:15px;display:flex;gap:8px;align-items:baseline}h3 small{color:var(--muted);font-weight:400}
.badge{margin-left:auto;font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--line)}
.s-pass .badge{background:var(--pass);color:#fff}.s-close .badge,.s-candidate .badge{background:var(--close);color:#fff}.s-fail .badge{background:var(--fail);color:#fff}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}figure{margin:0}figure img{width:100%;display:block;border-radius:10px;border:1px solid var(--line)}
figcaption{font-size:12px;color:var(--muted);margin-top:4px}.num{font-size:13px;color:var(--muted);margin:8px 0 0}
footer{color:var(--muted);font-size:13px;margin-top:28px}
@media (max-width:860px){.cols{grid-template-columns:1fr}}
</style></head><body><main>
<h1>${esc(title)}</h1>
<p class="sub"><span class="tot">${ios.platform}: ${pass(a)}/${names.length} at parity</span><span class="tot">${android.platform}: ${pass(b)}/${names.length} at parity</span>
One Expo app, two native ports. Each port is measured on its own platform against the original running there.</p>
${cards.join('\n')}
<footer><p><b>Pass</b> = ink match &ge; ${a.thresholds.inkMatch}%, no solid diff cluster over ${a.thresholds.maxClusterPx} px&sup2;, and every labelled React Native element found in the native accessibility tree within ${a.thresholds.framePt} pt (dp on Android). Same thresholds on both platforms. Light mode, first viewport only, status and navigation bars masked. Made with <a href="https://github.com/farisbasha/rewrite-anything">rewrite-anything</a>.</p></footer>
</main></body></html>
`;
  const file = path.join(out, 'index.html');
  fs.writeFileSync(file, html);
  return { html: file, screens: names.length };
}
