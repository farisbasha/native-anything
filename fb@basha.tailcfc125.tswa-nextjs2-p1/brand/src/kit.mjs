// Logo kit: SVG sources, PNG exports, favicons, app icon, lockups, avatar, animated mark. File names are the ones the
// README, the site and .github/assets already use.
import fs from 'node:fs';
import { out, write, svgToPng, icoFromPngs, readPixels } from './lib.mjs';
import { INK, PAPER, MARK_BARS_PATH, MARK_MODE, MARK_PATH, MARK_STOP_PATH, OTHER_LOGOTYPES, faviconSvg, logotype, logotypeOf, logotypeStacked, markDifferenceFile, markFile, markSmallFile, tileFile } from './logo.mjs';

const L = out('logo');
const S = 100; // logotype size inside the lockup files; clear space 0.5 S on every side

function lockupSvg(draw, { ink = INK, label = 'rewrite-anything' } = {}) {
  const probe = draw({ x: 0, y: 0, size: S, ink });
  const pad = 0.5 * S;
  const x = pad - probe.ink.x1;
  const y = pad - probe.ink.y1;
  const W = Math.ceil(probe.ink.x2 - probe.ink.x1 + 2 * pad);
  const H = Math.ceil(probe.ink.y2 - probe.ink.y1 + 2 * pad);
  const l = draw({ x, y, size: S, ink });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${l.svg}</svg>`;
}
/** The one-line logotype (tokens.json "logotype"). Same artwork as wordmark-*.svg. */
export const lockupH = ({ dark = false, mono = null } = {}) => lockupSvg(logotype, { ink: mono ?? (dark ? PAPER : INK) });
export const lockupAlt = (kind, { dark = false } = {}) => lockupSvg(logotypeOf(kind), { ink: dark ? PAPER : INK });
export const lockupV = ({ dark = false, mono = null } = {}) => lockupSvg(logotypeStacked, { ink: mono ?? (dark ? PAPER : INK) });

// ---- motion (CSS only; GitHub renders it inside <img>): bar 1 wipes in, bar 2 wipes in, the stop drops onto the baseline ----
export function markAnimated({ dark = false, loop = true, id = 'an', small = false } = {}) {
  if (MARK_MODE === 'file') return markAnimatedFile({ dark, loop, id, small });
  const ink = dark ? PAPER : INK;
  const total = loop ? 4000 : 700;
  const pct = (ms) => `${((ms / total) * 100).toFixed(2)}%`;
  const hold = loop ? `,${pct(3600)}` : '';
  const end = loop ? `${pct(3800)},100%{` : '';
  const wipe = (n, a, b) => `@keyframes ${id}${n}{0%,${pct(a)}{transform:scaleX(0)}${pct(b)}${hold}{transform:none}${end ? `${end}transform:scaleX(0)}` : ''}}`;
  const drop = `@keyframes ${id}s{0%,${pct(500)}{transform:translateY(-8px);opacity:0}${pct(700)}${hold}{transform:none;opacity:1}${end ? `${end}transform:translateY(-8px);opacity:0}` : ''}}`;
  const it = loop ? 'infinite' : '1';
  const an = (n) => `animation:${id}${n} ${total}ms cubic-bezier(.2,0,0,1) ${it} both`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="rewrite-anything">
<style>
.${id}1{transform-origin:4px 0;${an('1')}}.${id}2{transform-origin:4px 0;${an('2')}}.${id}s{${an('s')}}
${wipe('1', 0, 250)}${wipe('2', 200, 450)}${drop}
@media (prefers-reduced-motion:reduce){.${id}1,.${id}2,.${id}s{animation:none!important}}
</style>
<path class="${id}1" fill="${ink}" d="${MARK_BARS_PATH.split('z')[0]}z"/><path class="${id}2" fill="${ink}" d="${MARK_BARS_PATH.split('z')[1]}z"/><path class="${id}s" fill="${ink}" d="${MARK_STOP_PATH}"/>
</svg>`;
}

/**
 * Any file mark. A mark file with several <path> elements is a frame sequence (the onion skin): the frames light up one
 * after another and hold; with one path the whole mark rises into place. CSS only, and prefers-reduced-motion shows the
 * finished mark. The loop version fades the frames back together at the end of each cycle.
 */
function markAnimatedFile({ dark, loop, id, small = false }) {
  const total = loop ? 5200 : 2000;
  const pct = (ms) => `${((ms / total) * 100).toFixed(2)}%`;
  const it = loop ? 'infinite' : '1';
  const body = (small ? markSmallFile : markFile)(dark ? '#FFFFFF' : '#000000').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const paths = body.match(/<path\b[^>]*>/g) ?? [];
  if (paths.length < 2) {
    const keys = loop ? `@keyframes ${id}{0%{transform:translateY(6px);opacity:0}17.5%,90%{transform:none;opacity:1}100%{transform:translateY(6px);opacity:0}}` : `@keyframes ${id}{0%{transform:translateY(6px);opacity:0}100%{transform:none;opacity:1}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="rewrite-anything">
<style>.${id}{animation:${id} ${loop ? 4000 : 700}ms cubic-bezier(.2,0,0,1) ${it} both}${keys}@media (prefers-reduced-motion:reduce){.${id}{animation:none!important}}</style>
<g class="${id}">${body}</g>
</svg>`;
  }
  const lo = 0.14;
  const step = 420;
  const start = 250;
  const ramp = 260;
  let css = '';
  const els = paths.map((el, i) => {
    const t0 = start + i * step;
    const keys = loop
      ? `0%,${pct(t0)}{opacity:${lo}}${pct(t0 + ramp)},${pct(4300)}{opacity:1}${pct(4800)},100%{opacity:${lo}}`
      : `0%,${pct(t0)}{opacity:${lo}}${pct(t0 + ramp)},100%{opacity:1}`;
    css += `@keyframes ${id}${i}{${keys}}.${id}${i}{animation:${id}${i} ${total}ms cubic-bezier(.2,0,0,1) ${it} both}`;
    return el.replace('<path', `<path class="${id}${i}"`);
  });
  const reduce = paths.map((_, i) => `.${id}${i}`).join(',');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="rewrite-anything">
<style>${css}@media (prefers-reduced-motion:reduce){${reduce}{animation:none!important;opacity:1}}</style>
${els.join('')}
</svg>`;
}

/** Wrap an SVG for an exact-size raster: crisp edges, so 16/32/64 px renders land on whole pixels. */
const crisp = (svg) => (MARK_MODE === 'equals-stop' ? svg.replace('<svg ', '<svg shape-rendering="crispEdges" ') : svg);

export async function buildKit() {
  const files = [];
  const put = (f, d) => {
    write(f, d);
    files.push(f);
  };
  // variants/: the three 16 Dec directions stay as history; the logotype that is not chosen is kept next to them
  for (const k of OTHER_LOGOTYPES) for (const d of [false, true]) put(`${L}/variants/lockup-horizontal-${k}-${d ? 'dark' : 'light'}.svg`, lockupAlt(k, { dark: d }));
  // the Swiss "=." mark (equal, full stop), kept as a variant while another mark is the source
  put(`${L}/variants/equals-stop.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#000" d="${MARK_PATH}"/></svg>`);
  // the mark
  put(`${L}/mark.svg`, markFile(INK));
  put(`${L}/mark-dark.svg`, markFile(PAPER));
  put(`${L}/mark-mono-black.svg`, markFile('#000000'));
  put(`${L}/mark-mono-white.svg`, markFile('#FFFFFF'));
  for (const d of [false, true]) {
    const f = `${L}/mark-difference${d ? '-dark' : ''}.svg`;
    if (markDifferenceFile(d)) put(f, markDifferenceFile(d));
    else if (fs.existsSync(f)) fs.rmSync(f);
  }
  put(`${L}/mark-small.svg`, markSmallFile(INK));
  put(`${L}/mark-small-dark.svg`, markSmallFile(PAPER));
  put(`${L}/mark-small-mono-black.svg`, markSmallFile('#000000'));
  put(`${L}/mark-small-mono-white.svg`, markSmallFile('#FFFFFF'));
  put(`${L}/mark-animated.svg`, markAnimated({}));
  put(`${L}/mark-animated-dark.svg`, markAnimated({ dark: true, id: 'ad' }));
  put(`${L}/mark-animated-small.svg`, markAnimated({ small: true, id: 'as' }));
  put(`${L}/mark-animated-small-dark.svg`, markAnimated({ small: true, dark: true, id: 'az' }));
  put(`${L}/mark-snap-once.svg`, markAnimated({ loop: false, id: 'so' }));
  put(`${L}/mark-snap-once-dark.svg`, markAnimated({ loop: false, dark: true, id: 'sd' }));
  for (const d of [false, true]) {
    const n = d ? 'dark' : 'light';
    put(`${L}/lockup-horizontal-${n}.svg`, lockupH({ dark: d }));
    put(`${L}/lockup-stacked-${n}.svg`, lockupV({ dark: d }));
    put(`${L}/wordmark-${n}.svg`, lockupH({ dark: d }));
  }
  put(`${L}/lockup-horizontal-mono-black.svg`, lockupH({ mono: '#000000' }));
  put(`${L}/lockup-horizontal-mono-white.svg`, lockupH({ mono: '#FFFFFF' }));
  put(`${L}/lockup-stacked-mono-black.svg`, lockupV({ mono: '#000000' }));
  put(`${L}/lockup-stacked-mono-white.svg`, lockupV({ mono: '#FFFFFF' }));
  put(`${L}/app-icon.svg`, tileFile());
  put(`${L}/app-icon-square.svg`, tileFile());
  put(`${L}/app-icon-maskable.svg`, tileFile({ safe: 0.75 }));
  put(`${L}/avatar.svg`, tileFile());

  // PNG exports
  const png = async (name, svg, w, h, opt) => files.push(await svgToPng(svg, `${L}/${name}`, w, h, opt));
  const vb = (svg, w, h) => svg.replace(/viewBox="0 0 (\d+) (\d+)"/, (m, a, b) => `${m} width="${w}" height="${h}"`);
  for (const s of [1024, 512, 256, 128, 64, 32, 16]) {
    await png(`png/mark-${s}.png`, crisp(markFile(INK)), s, s);
    await png(`png/mark-dark-${s}.png`, crisp(markFile(PAPER)), s, s);
  }
  await png('png/mark-mono-black-512.png', markFile('#000000'), 512, 512);
  await png('png/mark-mono-white-512.png', markFile('#FFFFFF'), 512, 512);
  if (markDifferenceFile()) await png('png/mark-difference-512.png', markDifferenceFile(false), 512, 512);
  else if (fs.existsSync(`${L}/png/mark-difference-512.png`)) fs.rmSync(`${L}/png/mark-difference-512.png`);
  for (const s of [48, 32, 16, 512]) {
    await png(`png/mark-small-${s}.png`, crisp(markSmallFile(INK)), s, s);
    await png(`png/mark-small-dark-${s}.png`, crisp(markSmallFile(PAPER)), s, s);
  }
  for (const d of [false, true]) {
    const n = d ? 'dark' : 'light';
    for (const [name, svg] of [
      [`lockup-horizontal-${n}`, lockupH({ dark: d })],
      [`lockup-stacked-${n}`, lockupV({ dark: d })],
      [`wordmark-${n}`, lockupH({ dark: d })],
    ]) {
      const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
      await png(`png/${name}@2x.png`, vb(svg, w, h), w, h, { scale: 2 });
    }
  }
  // app icon, favicons, avatar: the tile cut, square corners (the OS masks)
  await png('png/app-icon-1024.png', crisp(tileFile()), 1024, 1024);
  await png('png/avatar-1024.png', crisp(tileFile()), 1024, 1024);
  await png('png/avatar-dark-1024.png', crisp(tileFile({ bg: PAPER, fg: INK })), 1024, 1024);
  await png('favicon/maskable-512.png', tileFile({ safe: 0.75 }), 512, 512);
  await png('favicon/icon-512.png', crisp(tileFile()), 512, 512);
  await png('favicon/icon-192.png', crisp(tileFile()), 192, 192);
  await png('favicon/apple-touch-icon.png', crisp(tileFile()), 180, 180);
  const fav = {};
  for (const s of [16, 32, 48]) {
    const f = `${L}/favicon/favicon-${s}.png`;
    await svgToPng(crisp(tileFile()), f, s, s);
    fav[s] = fs.readFileSync(f);
    files.push(f);
  }
  put(`${L}/favicon/favicon.ico`, icoFromPngs([16, 32, 48].map((s) => ({ size: s, buf: fav[s] }))));
  put(`${L}/favicon/favicon.svg`, faviconSvg());
  put(
    `${L}/favicon/site.webmanifest`,
    `${JSON.stringify({ name: 'rewrite-anything', short_name: 'rwa', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], theme_color: '#000000', background_color: '#FFFFFF', display: 'standalone' }, null, 2)}\n`,
  );
  if (MARK_MODE === 'equals-stop') await checkPixels();
  return files;
}

/**
 * The 16 and 32 px rasters must be pixel-exact (1.4): only pure black, pure white or fully transparent pixels, and the
 * 16 px free mark has ink exactly at columns 1-9 / rows 3-5 and 8-10, and columns 11-14 / rows 9-12.
 */
export async function checkPixels() {
  const names = ['png/mark-16.png', 'png/mark-32.png', 'png/mark-dark-16.png', 'png/mark-dark-32.png', 'png/mark-small-16.png', 'png/mark-small-32.png', 'favicon/favicon-16.png', 'favicon/favicon-32.png'];
  const px = await readPixels(names.map((n) => `${L}/${n}`));
  const problems = [];
  px.forEach((img, i) => {
    for (let p = 0; p < img.data.length; p += 4) {
      const [r, g, b, a] = img.data.slice(p, p + 4);
      const ok = a === 0 || (a === 255 && ((r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255)));
      if (!ok) {
        problems.push(`${names[i]}: pixel ${(p / 4) % img.w},${Math.floor(p / 4 / img.w)} is rgba(${r},${g},${b},${a}), not pure black/white/transparent`);
        break;
      }
    }
  });
  const m = px[0];
  const inkAt = (x, y) => m.data[(y * 16 + x) * 4 + 3] === 255;
  const want = (x, y) => (x >= 1 && x <= 9 && ((y >= 3 && y <= 5) || (y >= 8 && y <= 10))) || (x >= 11 && x <= 14 && y >= 9 && y <= 12);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inkAt(x, y) !== want(x, y)) problems.push(`png/mark-16.png: pixel ${x},${y} should be ${want(x, y) ? 'ink' : 'empty'}`);
  if (problems.length) throw new Error(`mark rasters are not pixel-exact:\n${problems.slice(0, 20).join('\n')}`);
  console.log('mark rasters: 16 and 32 px pixel-exact');
}
