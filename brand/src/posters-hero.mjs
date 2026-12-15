// README hero: headline, a cycling "from -> to" stack, and the parity board flipping red to green. Real numbers only.
import { pal, T, W, rect, pill, arrow, frame, doc } from './scene.mjs';
import { tile } from './tech.mjs';

const PAIRS = (d) => [
  { from: 'react-native', to: 'swiftui', title: 'React Native to SwiftUI', stat: `${d.ios.summary.pass} of ${d.ios.summary.total} screens PASS`, pack: d.packs[0] },
  { from: 'react-native', to: 'jetpack-compose', title: 'React Native to Jetpack Compose', stat: `${d.android.summary.pass} of ${d.android.summary.total} pass, ${d.android.summary.close} close (real device)`, pack: d.packs[1] },
  { from: 'react', to: 'expo', title: 'React web to Expo', stat: `${d.web.states.filter((s) => s.verdict === 'PASS').length} of ${d.web.states.length} states PASS, ${d.web.seeded.filter((s) => s.caught).length} of ${d.web.seeded.length} seeded defects caught`, pack: d.packs[2] },
  { from: 'gin', to: 'express', title: 'Gin to Express (API)', stat: `${d.apiExpress.pass} of ${d.apiExpress.total} requests identical so far`, pack: null },
];

export function heroInner(theme, d, { animate = true } = {}) {
  const p = pal(theme);
  const Tm = 15; // loop seconds
  const pc = (t) => +((t / Tm) * 100).toFixed(2);
  const thr = d.ios.thresholds.inkMatch;
  const lo = 80;
  const hi = 100;
  const bx = 812;
  const bw = 200;
  const X = (v) => bx + (bw * (Math.min(hi, Math.max(lo, v)) - lo)) / (hi - lo);
  const rows = d.ios.screens;
  const css = [];
  let body = '';

  // ---------- left: headline ----------
  body += T('Rewrite with any', { x: 64, y: 168, size: 50, font: 'h', fill: p.ink, track: -0.025 });
  body += T('agent. Prove it still', { x: 64, y: 226, size: 50, font: 'h', fill: p.ink, track: -0.025 });
  body += T('works the same.', { x: 64, y: 284, size: 50, font: 'h', fill: p.g, track: -0.025 });
  body += T('An open proof layer: a script, not a model,', { x: 64, y: 330, size: 19, font: 'b', fill: p.mute });
  body += T('decides PASS or FAIL for apps and backends.', { x: 64, y: 356, size: 19, font: 'b', fill: p.mute });

  // ---------- left: cycling from -> to ----------
  const pairs = PAIRS(d);
  const py = 410;
  pairs.forEach((pr, k) => {
    const a = pc(k * 3.6);
    const b = pc((k + 1) * 3.6);
    const cls = `pr${k}`;
    let g = '';
    g += `<g transform="translate(64 ${py})">${tile(pr.from, { theme, size: 72 })}</g>`;
    g += arrow({ x: 152, y: py + 36, len: 40, color: p.g });
    g += `<g transform="translate(208 ${py})">${tile(pr.to, { theme, size: 72 })}</g>`;
    const ts = Math.min(20, (292 * 20) / W(pr.title, { size: 20, font: 'hm' }));
    g += T(pr.title, { x: 304, y: py + 28, size: ts, font: 'hm', fill: p.ink });
    g += T(pr.stat, { x: 304, y: py + 54, size: Math.min(13, (292 * 13) / W(pr.stat, { size: 13, font: 'm' })), font: 'm', fill: p.mute });
    const st = pr.pack ? pr.pack.status : 'example';
    const pl = pill(st.toUpperCase(), { x: 304, y: py + 66, h: 22, size: 10.5, fill: 'none', stroke: p.border, color: p.mute, px: 10 });
    g += pl.svg;
    if (animate) {
      css.push(`.${cls}{opacity:${k === 0 ? 1 : 0};animation:${cls} ${Tm}s linear infinite both}`);
      const on = k === 0 ? `0%,${pc(3.4)}%{opacity:1}${pc(3.6)}%,${pc(Tm - 0.2)}%{opacity:0}${pc(Tm)}%{opacity:1}` : `0%,${Math.max(0, a - 0.2 / Tm * 100).toFixed(2)}%{opacity:0}${a + 1.2}%,${(b - 1.2).toFixed(2)}%{opacity:1}${b}%,100%{opacity:0}`;
      css.push(`@keyframes ${cls}{${on}}`);
    }
    body += `<g class="${cls}"${animate || k === 0 ? '' : ' display="none"'}>${g}</g>`;
  });

  // ---------- right: parity board ----------
  const PX = 624;
  const PY = 108;
  const PW = 592;
  const PH = 432;
  let bd = '';
  bd += rect(PX, PY, PW, PH, 18, p.panel, p.border, 1.5);
  bd += T('Streakly', { x: PX + 32, y: PY + 48, size: 24, font: 'h', fill: p.ink, track: -0.02 });
  bd += T('React Native to SwiftUI', { x: PX + 32 + W('Streakly', { size: 24, font: 'h', track: -0.02 }) + 14, y: PY + 48, size: 15, font: 'b', fill: p.mute });
  bd += T(`${d.ios.device}, iOS ${d.ios.tools.ios}, ${d.ios.appearance}, first viewport`, { x: PX + 32, y: PY + 72, size: 12, font: 'm', fill: p.mute });
  const nFirst = rows.filter((r) => r.first >= thr).length;
  const nFinal = rows.filter((r) => r.ink >= thr).length;
  const flipIdx = rows.map((r, i) => (r.first < thr && r.ink >= thr ? i : -1)).filter((i) => i >= 0);
  const cnt = (n, col, cls, op) => `<g class="${cls}" opacity="${op}"${op === 0 && !animate ? ' display="none"' : ''}>${T(`${n}/${rows.length}`, { x: PX + PW - 32, y: PY + 60, size: 36, font: 'mx', fill: col, anchor: 'end', track: -0.02 })}</g>`;
  if (animate) {
    for (let k = 0; k <= flipIdx.length; k++) {
      const n = nFirst + k;
      const startT = k === 0 ? 0 : 1.5 + flipIdx[k - 1] * 0.6 + 0.5;
      const endT = k === flipIdx.length ? 13.1 : 1.5 + flipIdx[k] * 0.6 + 0.5;
      bd += cnt(n, n === rows.length ? p.g : p.red, `cn${k}`, k === flipIdx.length ? 1 : 0);
      css.push(`.cn${k}{animation:cn${k} ${Tm}s linear infinite both}@keyframes cn${k}{0%,${startT === 0 ? 0 : pc(startT)}%{opacity:${startT === 0 ? 1 : 0}}${startT === 0 ? '' : `${pc(startT + 0.01)}%{opacity:1}`}${pc(endT)}%{opacity:1}${pc(endT + 0.01)}%,${pc(13.1)}%{opacity:${k === flipIdx.length ? 1 : 0}}${pc(13.3)}%{opacity:${k === flipIdx.length ? 0 : 0}}${pc(13.31)}%,100%{opacity:${k === 0 ? 1 : 0}}}`);
    }
  } else bd += cnt(nFinal, p.g, 'cn', 1);
  bd += T('screens at parity', { x: PX + PW - 32, y: PY + 80, size: 11, font: 'm', fill: p.mute, anchor: 'end', track: 0.04 });
  const RY0 = PY + 124;
  const pitch = 60;
  // threshold tick and axis
  bd += `<line x1="${X(thr).toFixed(1)}" y1="${RY0 - 18}" x2="${X(thr).toFixed(1)}" y2="${RY0 + pitch * (rows.length - 1) + 22}" stroke="${p.mute}" stroke-width="1.5" stroke-dasharray="3 4"/>`;
  bd += T(`threshold ${thr}%`, { x: X(thr), y: RY0 - 26, size: 11, font: 'm', fill: p.mute, anchor: 'middle' });
  bd += T('ink match', { x: bx, y: RY0 - 26, size: 11, font: 'm', fill: p.mute });
  rows.forEach((r, i) => {
    const y = RY0 + i * pitch;
    const first = r.first;
    const fin = r.ink;
    const flips = first < thr && fin >= thr;
    const s0 = 1.5 + i * 0.6;
    const t1 = s0 + 0.8;
    bd += T(r.route, { x: PX + 32, y: y + 6, size: 16, font: 'mb', fill: p.ink });
    bd += T(`${r.runs} runs`, { x: PX + 32, y: y + 26, size: 11, font: 'm', fill: p.mute });
    bd += rect(bx, y - 5, bw, 10, 5, p.track);
    const finW = X(fin) - bx;
    const scale0 = Math.max(0.02, (X(first) - bx) / finW);
    const cl = `b${i}`;
    bd += `<rect class="${cl}" x="${bx}" y="${y - 5}" width="${finW.toFixed(1)}" height="10" rx="5" fill="${fin >= thr ? p.gf : p.red}" style="transform-box:fill-box;transform-origin:0 50%"/>`;
    bd += `<g class="${cl}f" opacity="${flips ? 0 : 0}">${T(first.toFixed(2), { x: bx + bw + 18, y: y + 6, size: 15, font: 'mb', fill: p.red })}</g>`;
    bd += `<g class="${cl}l">${T(fin.toFixed(2), { x: bx + bw + 18, y: y + 6, size: 15, font: 'mb', fill: fin >= thr ? p.g : p.red })}</g>`;
    const failP = pill('FAIL', { x: PX + PW - 32 - 64, y: y - 13, h: 26, w: 64, size: 11, fill: p.redSoft, color: p.red, cls: `${cl}pf` });
    const passP = pill('PASS', { x: PX + PW - 32 - 64, y: y - 13, h: 26, w: 64, size: 11, fill: p.greenSoft, color: p.g, cls: `${cl}pp` });
    bd += failP.svg + passP.svg;
    if (animate) {
      const f = (n) => pc(n);
      if (flips) {
        css.push(`.${cl}{transform:scaleX(1);fill:${p.gf};animation:${cl} ${Tm}s linear infinite both}`);
        css.push(`@keyframes ${cl}{0%,${f(s0)}%{transform:scaleX(${scale0.toFixed(3)});fill:${p.red}}${f(t1)}%,${f(13.1)}%{transform:scaleX(1);fill:${p.gf}}${f(13.3)}%,100%{transform:scaleX(${scale0.toFixed(3)});fill:${p.red}}}`);
        css.push(`.${cl}f{animation:${cl}f ${Tm}s linear infinite both}@keyframes ${cl}f{0%,${f(s0)}%{opacity:1}${f(s0 + 0.2)}%,${f(13.1)}%{opacity:0}${f(13.3)}%,100%{opacity:1}}`);
        css.push(`.${cl}l{animation:${cl}l ${Tm}s linear infinite both}@keyframes ${cl}l{0%,${f(s0 + 0.2)}%{opacity:0}${f(t1)}%,${f(13.1)}%{opacity:1}${f(13.3)}%,100%{opacity:0}}`);
        css.push(`.${cl}pf{opacity:0;animation:${cl}pf ${Tm}s linear infinite both}@keyframes ${cl}pf{0%,${f(s0 + 0.2)}%{opacity:1}${f(t1)}%,${f(13.1)}%{opacity:0}${f(13.3)}%,100%{opacity:1}}`);
        css.push(`.${cl}pp{animation:${cl}pp ${Tm}s linear infinite both}@keyframes ${cl}pp{0%,${f(s0 + 0.2)}%{opacity:0}${f(t1)}%,${f(13.1)}%{opacity:1}${f(13.3)}%,100%{opacity:0}}`);
      } else {
        css.push(`.${cl}f{display:none}`);
      }
    }
    const hide = (c) => (bd = bd.replace(`<g class="${c}">`, `<g class="${c}" display="none">`));
    if (!(animate && flips)) {
      hide(`${cl}pf`);
      if (fin < thr) {
        bd = bd.replace(`<g class="${cl}pf" display="none">`, `<g class="${cl}pf">`);
        hide(`${cl}pp`);
      }
    }
    if (!flips) bd = bd.replace(`<g class="${cl}f" opacity="0">`, `<g class="${cl}f" display="none" opacity="0">`);
  });
  bd += T('first run, then final run. Bar ends at the ink match of the last run.', { x: PX + 32, y: PY + PH - 22, size: 11.5, font: 'm', fill: p.mute });
  if (animate) {
    css.push(`.board{animation:bo ${Tm}s linear infinite both}@keyframes bo{0%,${pc(12.6)}%{opacity:1}${pc(13)}%,${pc(13.5)}%{opacity:0}${pc(14)}%,100%{opacity:1}}`);
  }
  body += `<g class="board">${bd}</g>`;
  const style = animate ? `<style>${css.join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>` : '';
  return frame(theme, body, { sources: [d.ios.source], tag: 'PROOF, NOT VIBES', uid: 'h', defs: style });
}

export const heroSvg = (theme, d, o) => doc(1280, 640, heroInner(theme, d, o));
