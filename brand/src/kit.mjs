// Logo kit: SVG sources, PNG exports, favicons, app icon, lockups, avatar, animated mark.
import fs from 'node:fs';
import { out, write, svgToPng, icoFromPngs, rootOut } from './lib.mjs';
import { C, markA, markB, markC, svgWrap, wordmark, sq } from './logo.mjs';

const L = out('logo');
const sv = (body, o = {}) => svgWrap(body, o);
const A = (o) => sv(markA(o));
const B = (o) => sv(markB(o));

export function lockupH({ dark = false, mono = null } = {}) {
  const w = wordmark({ size: 50, dark, mono });
  const mk = 112;
  const gap = 28;
  const total = mk + gap + w.width;
  const W = 760;
  const x = (W - total) / 2;
  const word = wordmark({ size: 50, x: x + mk + gap, y: 110 + 50 * 0.36, dark, mono });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 220" role="img" aria-label="rewrite-anything"><g transform="translate(${x.toFixed(2)} 54) scale(${mk / 64})">${markA({ dark, mono })}</g>${word.svg}</svg>`;
}
export function lockupV({ dark = false, mono = null } = {}) {
  const size = 44;
  const w = wordmark({ size, dark, mono });
  const W = 520;
  const word = wordmark({ size, x: (W - w.width) / 2, y: 290, dark, mono });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 330" role="img" aria-label="rewrite-anything"><g transform="translate(${(W - 168) / 2} 28) scale(${168 / 64})">${markA({ dark, mono })}</g>${word.svg}</svg>`;
}
export function wordmarkSvg({ dark = false, mono = null } = {}) {
  const w = wordmark({ size: 50, dark, mono, x: 8, y: 8 + 50 * 0.78 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(w.width + 16).toFixed(1)} 66" role="img" aria-label="rewrite-anything">${w.svg}</svg>`;
}

// ---- animated mark (CSS only; GitHub renders it inside <img>) ----
export function markAnimated({ dark = false, loop = true, id = 'an' } = {}) {
  const a = dark ? C.inkD : C.ink;
  const b = C.g;
  const cw = dark ? C.gtd : C.g;
  const pa = sq(5, 5, 38, 38, 9);
  const pb = sq(21, 21, 38, 38, 9);
  const g2 = 4.5 + 2.2 * 2;
  const dur = loop ? '7s' : '1.4s';
  const it = loop ? 'infinite' : '1';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="rewrite-anything mark: two frames snap together and a check appears">
<style>
.${id}mv{animation:${id}mv ${dur} cubic-bezier(.3,1.45,.5,1) ${it} both}
.${id}mi{animation:${id}mi ${dur} cubic-bezier(.3,1.45,.5,1) ${it} both}
.${id}ck{stroke-dasharray:1;animation:${id}ck ${dur} ease-out ${it} both}
.${id}fa{animation:${id}fa ${dur} ease-out ${it} both}
@keyframes ${id}mv{0%,6%{transform:translate(30px,30px)}${loop ? '26%,88%' : '60%,100%'}{transform:translate(0,0)}${loop ? '96%,100%{transform:translate(30px,30px)}' : ''}}
@keyframes ${id}mi{0%,6%{transform:translate(-30px,-30px)}${loop ? '26%,88%' : '60%,100%'}{transform:translate(0,0)}${loop ? '96%,100%{transform:translate(-30px,-30px)}' : ''}}
@keyframes ${id}ck{0%,30%{stroke-dashoffset:1}${loop ? '42%,88%' : '85%,100%'}{stroke-dashoffset:0}${loop ? '96%,100%{stroke-dashoffset:1}' : ''}}
@keyframes ${id}fa{0%,22%{opacity:0}${loop ? '30%,88%' : '70%,100%'}{opacity:1}${loop ? '96%,100%{opacity:0}' : ''}}
@media (prefers-reduced-motion:reduce){.${id}mv,.${id}mi,.${id}ck,.${id}fa{animation:none!important;stroke-dashoffset:0}}
</style>
<defs>
<clipPath id="${id}w1"><circle cx="43" cy="21" r="8"/></clipPath>
<clipPath id="${id}w2"><circle cx="21" cy="43" r="8"/></clipPath>
<mask id="${id}a" maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80"><rect x="-8" y="-8" width="80" height="80" fill="#fff"/><g clip-path="url(#${id}w1)"><path class="${id}mv" d="${pb}" fill="none" stroke="#000" stroke-width="${g2}"/></g></mask>
<mask id="${id}b" maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80"><rect x="-8" y="-8" width="80" height="80" fill="#fff"/><g clip-path="url(#${id}w2)"><path class="${id}mi" d="${pa}" fill="none" stroke="#000" stroke-width="${g2}"/></g></mask>
</defs>
<path d="${pa}" fill="none" stroke="${a}" stroke-width="4.5" mask="url(#${id}a)"/>
<g class="${id}mv"><path d="${pb}" fill="none" stroke="${b}" stroke-width="4.5" mask="url(#${id}b)"/></g>
<path class="${id}ck" pathLength="1" d="M26.5 32.5 30.8 36.8 38.2 27.4" fill="none" stroke="${cw}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}

// ---- app icon tile ----
export function appIconSvg({ rounded = true, safe = 1 } = {}) {
  const bg = C.ink;
  const r = rounded ? 'rx="14.4"' : '';
  const m = markB({ dark: true });
  // the Block mark centred on an ink tile; optical centre of mark bbox (5..61) is 33
  const s = 0.74 * safe;
  const t = (64 - 56 * s) / 2 - 5 * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" ${r} fill="${bg}"/><g transform="translate(${t.toFixed(2)} ${t.toFixed(2)}) scale(${s})">${m}</g></svg>`;
}

export async function buildKit() {
  const files = [];
  const put = (f, d) => {
    write(f, d);
    files.push(f);
  };
  // variants
  for (const [k, fn] of [['A-interlock', markA], ['B-block', markB], ['C-registration', markC]]) {
    put(`${L}/variants/${k}-light.svg`, sv(fn({})));
    put(`${L}/variants/${k}-dark.svg`, sv(fn({ dark: true })));
  }
  // chosen mark: A full, B small
  put(`${L}/mark.svg`, A({}));
  put(`${L}/mark-dark.svg`, A({ dark: true }));
  put(`${L}/mark-mono-black.svg`, A({ mono: '#000000' }));
  put(`${L}/mark-mono-white.svg`, A({ mono: '#FFFFFF' }));
  put(`${L}/mark-small.svg`, B({}));
  put(`${L}/mark-small-dark.svg`, B({ dark: true }));
  put(`${L}/mark-small-mono-black.svg`, B({ mono: '#000000' }));
  put(`${L}/mark-small-mono-white.svg`, B({ mono: '#FFFFFF' }));
  put(`${L}/mark-animated.svg`, markAnimated({}));
  put(`${L}/mark-animated-dark.svg`, markAnimated({ dark: true }));
  put(`${L}/mark-snap-once.svg`, markAnimated({ loop: false, id: 'so' }));
  put(`${L}/mark-snap-once-dark.svg`, markAnimated({ loop: false, dark: true, id: 'sd' }));
  // lockups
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
    await png(`png/mark-${s}.png`, A({}), s, s);
    await png(`png/mark-dark-${s}.png`, A({ dark: true }), s, s);
  }
  await png('png/mark-mono-black-512.png', A({ mono: '#000000' }), 512, 512);
  await png('png/mark-mono-white-512.png', A({ mono: '#FFFFFF' }), 512, 512);
  for (const s of [48, 32, 16]) {
    await png(`png/mark-small-${s}.png`, B({}), s, s);
    await png(`png/mark-small-dark-${s}.png`, B({ dark: true }), s, s);
  }
  await png('png/mark-small-512.png', B({}), 512, 512);
  await png('png/mark-small-dark-512.png', B({ dark: true }), 512, 512);
  for (const d of [false, true]) {
    const n = d ? 'dark' : 'light';
    await png(`png/lockup-horizontal-${n}@2x.png`, lockupH({ dark: d }), 1520, 440);
    await png(`png/lockup-stacked-${n}@2x.png`, lockupV({ dark: d }), 1040, 660);
    await png(`png/wordmark-${n}@2x.png`, wordmarkSvg({ dark: d }), 1200, 120);
  }
  // app icon + favicons + avatar
  await png('png/app-icon-1024.png', appIconSvg({ rounded: false }), 1024, 1024, { bg: C.ink });
  await png('png/app-icon-rounded-1024.png', appIconSvg({ rounded: true }), 1024, 1024);
  await png('favicon/maskable-512.png', appIconSvg({ rounded: false, safe: 0.82 }), 512, 512, { bg: C.ink });
  await png('favicon/icon-512.png', appIconSvg({ rounded: true }), 512, 512);
  await png('favicon/icon-192.png', appIconSvg({ rounded: true }), 192, 192);
  await png('favicon/apple-touch-icon.png', appIconSvg({ rounded: false, safe: 0.92 }), 180, 180, { bg: C.ink });
  const fav = {};
  for (const s of [16, 32, 48]) {
    const f = `${L}/favicon/favicon-${s}.png`;
    await svgToPng(B({}), f, s, s);
    fav[s] = fs.readFileSync(f);
    files.push(f);
  }
  put(`${L}/favicon/favicon.ico`, icoFromPngs([16, 32, 48].map((s) => ({ size: s, buf: fav[s] }))));
  put(
    `${L}/favicon/favicon.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.i{stroke:${C.ink}}@media (prefers-color-scheme:dark){.i{stroke:${C.inkD}}}</style><path class="i" d="${sq(5, 5, 36, 36, 10, 1.25)}" fill="none" stroke-width="8"/><path d="${sq(19, 19, 42, 42, 11, 1.25)}" fill="${C.g}"/><path d="M28 40.5 36 48.5 52 30.5" fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  );
  put(
    `${L}/favicon/site.webmanifest`,
    `${JSON.stringify({ name: 'rewrite-anything', short_name: 'rwa', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }], theme_color: C.ink, background_color: C.ink, display: 'standalone' }, null, 2)}\n`,
  );
  // social avatar: ink tile, Block mark with a safe zone that survives a circle crop
  const av = (dark) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${dark ? C.bgD : C.ink}"/><g transform="translate(${(64 - 56 * 0.62) / 2 - 5 * 0.62} ${(64 - 56 * 0.62) / 2 - 5 * 0.62}) scale(0.62)">${markB({ dark: true })}</g></svg>`;
  await png('png/avatar-1024.png', av(false), 1024, 1024, { bg: C.ink });
  await png('png/avatar-dark-1024.png', av(true), 1024, 1024, { bg: C.bgD });
  put(`${L}/avatar.svg`, av(false));
  return files;
}
