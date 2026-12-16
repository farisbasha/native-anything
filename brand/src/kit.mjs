// Logo kit: SVG sources, PNG exports, favicons, app icon, lockups, avatar, animated mark.
import fs from 'node:fs';
import { out, write, svgToPng, icoFromPngs } from './lib.mjs';
import { C, mark, markSmall, svgWrap, wordmark } from './logo.mjs';

const L = out('logo');
const sv = (body, o = {}) => svgWrap(body, o);
const M = (o) => sv(mark(o));
const S = (o) => sv(markSmall(o));

export function lockupH({ dark = false, mono = null } = {}) {
  const size = 58;
  const w = wordmark({ size, dark, mono });
  const mk = 112;
  const gap = 26;
  const W = 760;
  const x = (W - (mk + gap + w.width)) / 2;
  const word = wordmark({ size, x: x + mk + gap, y: 110 + size * 0.34, dark, mono });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 220" role="img" aria-label="rewrite-anything"><g transform="translate(${x.toFixed(2)} 54) scale(${mk / 64})">${mark({ dark, mono, uid: 'lh' })}</g>${word.svg}</svg>`;
}
export function lockupV({ dark = false, mono = null } = {}) {
  const size = 50;
  const w = wordmark({ size, dark, mono });
  const W = 520;
  const word = wordmark({ size, x: (W - w.width) / 2, y: 290, dark, mono });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 330" role="img" aria-label="rewrite-anything"><g transform="translate(${(W - 168) / 2} 28) scale(${168 / 64})">${mark({ dark, mono, uid: 'lv' })}</g>${word.svg}</svg>`;
}
export function wordmarkSvg({ dark = false, mono = null } = {}) {
  const w = wordmark({ size: 50, dark, mono, x: 8, y: 8 + 50 * 0.8 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(w.width + 16).toFixed(1)} 66" role="img" aria-label="rewrite-anything">${w.svg}</svg>`;
}

// ---- animated mark (CSS only; GitHub renders it inside <img>): the new phone slides in, the equals sign lands ----
export function markAnimated({ dark = false, loop = true, id = 'an' } = {}) {
  const dur = loop ? '6s' : '1.4s';
  const it = loop ? 'infinite' : '1';
  const body = mark({ dark, uid: id });
  // split the mark into its parts so each can move: outline + notch (before), solid phone (after), equals
  const parts = body.split('\n');
  const [defs, before, notch, after, eq] = parts;
  const k = (name, from, mid, end) => `@keyframes ${id}${name}{0%,8%{${from}}${loop ? '30%,86%' : '70%,100%'}{${mid}}${loop ? `94%,100%{${end}}` : ''}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="rewrite-anything mark: the rewritten phone slides in next to the original and an equals sign appears">
<style>
.${id}a{animation:${id}a ${dur} cubic-bezier(.3,1.45,.5,1) ${it} both}
.${id}e{transform-origin:32px 32px;animation:${id}e ${dur} cubic-bezier(.3,1.45,.5,1) ${it} both}
${k('a', 'transform:translateX(-36px);opacity:0', 'transform:none;opacity:1', 'transform:translateX(-36px);opacity:0')}
${k('e', 'transform:scaleX(0)', 'transform:none', 'transform:scaleX(0)')}
@media (prefers-reduced-motion:reduce){.${id}a,.${id}e{animation:none!important}}
</style>
${defs}${before}${notch}<g class="${id}a">${after}</g><g class="${id}e">${eq}</g>
</svg>`;
}

// ---- app icon tile: the mark on sun ----
export function appIconSvg({ rounded = true, safe = 1 } = {}) {
  const r = rounded ? 'rx="14.4"' : '';
  const s = 0.68 * safe;
  const t = (64 - 64 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" ${r} fill="${C.sun}"/><g transform="translate(${t.toFixed(2)} ${t.toFixed(2)}) scale(${s.toFixed(4)})">${mark({ uid: `ai${rounded ? 'r' : 's'}${Math.round(safe * 100)}` })}</g></svg>`;
}
const smallTile = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${C.sun}"/><g transform="translate(6 6) scale(.8125)">${markSmall({ uid: 't' })}</g></svg>`;

export async function buildKit() {
  const files = [];
  const put = (f, d) => {
    write(f, d);
    files.push(f);
  };
  // the three directions proposed on 16 Dec (Daylight chosen); kept for the record
  for (const f of fs.existsSync(`${L}/variants`) ? fs.readdirSync(`${L}/variants`) : []) fs.rmSync(`${L}/variants/${f}`);
  put(`${L}/variants/daylight.svg`, M({}));
  put(`${L}/variants/proof-print.svg`, sv(`<g fill="none" stroke="#2343C4"><rect x="3" y="3" width="58" height="58" rx="10" stroke-width="4"/><rect x="9.5" y="9.5" width="45" height="45" rx="5" stroke-width="1.6"/></g><rect x="19" y="22" width="26" height="6.5" rx="1.5" fill="#2343C4"/><rect x="19" y="35.5" width="26" height="6.5" rx="1.5" fill="#2343C4"/>`));
  put(`${L}/variants/swiss.svg`, sv('<rect width="64" height="64" fill="#000"/><rect x="14" y="20" width="36" height="8" fill="#fff"/><rect x="14" y="36" width="36" height="8" fill="#fff"/>'));
  // the mark (40 px and up) and the small cut (16-32 px)
  put(`${L}/mark.svg`, M({}));
  put(`${L}/mark-dark.svg`, M({ dark: true }));
  put(`${L}/mark-mono-black.svg`, M({ mono: '#000000' }));
  put(`${L}/mark-mono-white.svg`, M({ mono: '#FFFFFF' }));
  put(`${L}/mark-small.svg`, S({}));
  put(`${L}/mark-small-dark.svg`, S({ dark: true }));
  put(`${L}/mark-small-mono-black.svg`, S({ mono: '#000000' }));
  put(`${L}/mark-small-mono-white.svg`, S({ mono: '#FFFFFF' }));
  put(`${L}/mark-animated.svg`, markAnimated({}));
  put(`${L}/mark-animated-dark.svg`, markAnimated({ dark: true }));
  put(`${L}/mark-snap-once.svg`, markAnimated({ loop: false, id: 'so' }));
  put(`${L}/mark-snap-once-dark.svg`, markAnimated({ loop: false, dark: true, id: 'sd' }));
  for (const d of [false, true]) {
    const n = d ? 'dark' : 'light';
    put(`${L}/lockup-horizontal-${n}.svg`, lockupH({ dark: d }));
    put(`${L}/lockup-stacked-${n}.svg`, lockupV({ dark: d }));
    put(`${L}/wordmark-${n}.svg`, wordmarkSvg({ dark: d }));
  }
  put(`${L}/lockup-horizontal-mono-black.svg`, lockupH({ mono: '#000000' }));
  put(`${L}/lockup-horizontal-mono-white.svg`, lockupH({ mono: '#FFFFFF' }));
  put(`${L}/lockup-stacked-mono-black.svg`, lockupV({ mono: '#000000' }));
  put(`${L}/lockup-stacked-mono-white.svg`, lockupV({ mono: '#FFFFFF' }));
  put(`${L}/app-icon.svg`, appIconSvg({ rounded: true }));
  put(`${L}/app-icon-square.svg`, appIconSvg({ rounded: false }));
  put(`${L}/app-icon-maskable.svg`, appIconSvg({ rounded: false, safe: 0.82 }));

  // PNG exports
  const png = async (name, svg, w, h, opt) => files.push(await svgToPng(svg, `${L}/${name}`, w, h, opt));
  for (const s of [1024, 512, 256, 128, 64]) {
    await png(`png/mark-${s}.png`, M({}), s, s);
    await png(`png/mark-dark-${s}.png`, M({ dark: true }), s, s);
  }
  await png('png/mark-mono-black-512.png', M({ mono: '#000000' }), 512, 512);
  await png('png/mark-mono-white-512.png', M({ mono: '#FFFFFF' }), 512, 512);
  for (const s of [48, 32, 16]) {
    await png(`png/mark-small-${s}.png`, S({}), s, s);
    await png(`png/mark-small-dark-${s}.png`, S({ dark: true }), s, s);
  }
  await png('png/mark-small-512.png', S({}), 512, 512);
  await png('png/mark-small-dark-512.png', S({ dark: true }), 512, 512);
  for (const d of [false, true]) {
    const n = d ? 'dark' : 'light';
    await png(`png/lockup-horizontal-${n}@2x.png`, lockupH({ dark: d }), 1520, 440);
    await png(`png/lockup-stacked-${n}@2x.png`, lockupV({ dark: d }), 1040, 660);
    await png(`png/wordmark-${n}@2x.png`, wordmarkSvg({ dark: d }), 1200, 120);
  }
  // app icon + favicons + avatar
  await png('png/app-icon-1024.png', appIconSvg({ rounded: false }), 1024, 1024, { bg: C.sun });
  await png('png/app-icon-rounded-1024.png', appIconSvg({ rounded: true }), 1024, 1024);
  await png('favicon/maskable-512.png', appIconSvg({ rounded: false, safe: 0.82 }), 512, 512, { bg: C.sun });
  await png('favicon/icon-512.png', appIconSvg({ rounded: true }), 512, 512);
  await png('favicon/icon-192.png', appIconSvg({ rounded: true }), 192, 192);
  await png('favicon/apple-touch-icon.png', appIconSvg({ rounded: false, safe: 0.92 }), 180, 180, { bg: C.sun });
  const fav = {};
  for (const s of [16, 32, 48]) {
    const f = `${L}/favicon/favicon-${s}.png`;
    await svgToPng(s < 48 ? smallTile() : appIconSvg({ rounded: true }), f, s, s);
    fav[s] = fs.readFileSync(f);
    files.push(f);
  }
  put(`${L}/favicon/favicon.ico`, icoFromPngs([16, 32, 48].map((s) => ({ size: s, buf: fav[s] }))));
  put(`${L}/favicon/favicon.svg`, smallTile());
  put(
    `${L}/favicon/site.webmanifest`,
    `${JSON.stringify({ name: 'rewrite-anything', short_name: 'rwa', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], theme_color: C.sun, background_color: C.sun, display: 'standalone' }, null, 2)}\n`,
  );
  // social avatar: sun tile, the mark inside the circle-crop safe zone
  const av = (dark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${dark ? C.night : C.sun}"/><g transform="translate(14 14) scale(.5625)">${mark({ dark, uid: `av${dark ? 'd' : ''}` })}</g></svg>`;
  await png('png/avatar-1024.png', av(false), 1024, 1024, { bg: C.sun });
  await png('png/avatar-dark-1024.png', av(true), 1024, 1024, { bg: C.night });
  put(`${L}/avatar.svg`, av(false));
  return files;
}
