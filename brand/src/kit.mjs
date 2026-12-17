// Logo kit. Two sources, copied byte for byte from the approved Wildcard direction: logo/src/mark.svg (the mark, one
// path in a 64 x 64 box) and logo/src/lockup.svg (the mark beside the outlined "rewrite-anything" logotype). Every other
// logo file (colours, tiles, favicons, avatar, PNGs) is derived here, so a changed mark is a changed source file and
// `node build.mjs logo`.
import fs from 'node:fs';
import { icoFromPngs, out, rootOut, svgToPng, tokens, write } from './lib.mjs';

const T = tokens();
const L = T.color.light;
const D = T.color.dark;

const src = (f) => fs.readFileSync(out('logo', 'src', f), 'utf8').trim();
/** The mark's path data, from the source. */
export const MARK_D = /\sd="([^"]+)"/.exec(src('mark.svg'))[1];
const lockupSrc = src('lockup.svg');
const [markFill, typeFill] = [...lockupSrc.matchAll(/fill="(#[0-9A-Fa-f]{3,6})"/g)].map((m) => m[1]);
export const LOCKUP_VIEWBOX = /viewBox="([^"]+)"/.exec(lockupSrc)[1];
export const LOCKUP_RATIO = (() => {
  const [, , w, h] = LOCKUP_VIEWBOX.split(' ').map(Number);
  return w / h;
})();

export const markSvg = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${fill}" fill-rule="evenodd" d="${MARK_D}"/></svg>\n`;
/** The lockup with the mark and the logotype in the given colours (the source's own colours by default). */
export const lockupSvg = (mark = markFill, type = typeFill) => `${lockupSrc.replace(`fill="${markFill}"`, `fill="${mark}"`).replace(`fill="${typeFill}"`, `fill="${type}"`)}\n`;
/** Inner markup of the lockup (for inlining in a page or poster at any size). */
export const lockupInner = (mark, type) => lockupSvg(mark, type).replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');
/** A tile: the white mark on a blue square. The mark is optically centred (its ink sits up and right of the box). */
export const tileSvg = ({ rx = 0, scale = 0.7, bg = L.blue, fg = '#FFFFFF' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"${rx ? ` rx="${rx}"` : ''} fill="${bg}"/><g transform="translate(33.2 30.8) scale(${scale}) translate(-32 -32)"><path fill="${fg}" fill-rule="evenodd" d="${MARK_D}"/></g></svg>\n`;

/** Every SVG file of the kit: name -> content. */
export function kitSvgs() {
  return {
    'mark.svg': markSvg(L.blue),
    'mark-dark.svg': markSvg(D.blue),
    'mark-white.svg': markSvg('#FFFFFF'),
    'mark-black.svg': markSvg('#000000'),
    'lockup-light.svg': lockupSvg(L.blue, L.ink),
    'lockup-dark.svg': lockupSvg(D.blue, D.ink),
    'lockup-white.svg': lockupSvg('#FFFFFF', '#FFFFFF'),
    'lockup-black.svg': lockupSvg('#000000', '#000000'),
    'icon.svg': tileSvg({ rx: 14 }),
    'app-icon.svg': tileSvg(),
    'app-icon-maskable.svg': tileSvg({ scale: 0.52 }),
    'avatar.svg': tileSvg(),
    'favicon.svg': tileSvg({ rx: 12, scale: 0.82 }),
  };
}

/** PNG exports: path under logo/ -> [svg, width, height]. */
function kitPngs() {
  const s = kitSvgs();
  const [, , lw, lh] = LOCKUP_VIEWBOX.split(' ').map(Number);
  const lock = (k, w) => [s[k], w, Math.round((w * lh) / lw)];
  return {
    'png/mark-512.png': [s['mark.svg'], 512, 512],
    'png/mark-dark-512.png': [s['mark-dark.svg'], 512, 512],
    'png/icon-1024.png': [s['icon.svg'], 1024, 1024],
    'png/avatar-512.png': [s['avatar.svg'], 512, 512],
    'png/lockup-light-1200.png': lock('lockup-light.svg', 1200),
    'png/lockup-dark-1200.png': lock('lockup-dark.svg', 1200),
    'favicon/apple-touch-icon.png': [s['app-icon.svg'], 180, 180],
    'favicon/icon-192.png': [s['app-icon.svg'], 192, 192],
    'favicon/icon-512.png': [s['app-icon.svg'], 512, 512],
    'favicon/maskable-512.png': [s['app-icon-maskable.svg'], 512, 512],
  };
}
export const KIT_FILES = () => [...Object.keys(kitSvgs()), ...Object.keys(kitPngs()), 'favicon/favicon.svg', 'favicon/favicon.ico', 'favicon/site.webmanifest'];

const MANIFEST = `${JSON.stringify(
  {
    name: 'rewrite-anything',
    short_name: 'rewrite-anything',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: L.blue,
    background_color: '#FFFFFF',
    display: 'standalone',
  },
  null,
  2,
)}\n`;

/** Write the kit (needs Chrome for the PNGs) and copy the files the site and the README use. */
export async function buildKit() {
  const files = [];
  for (const [f, s] of Object.entries(kitSvgs())) files.push(write(out('logo', f), s));
  for (const [f, [svg, w, h]] of Object.entries(kitPngs())) {
    await svgToPng(svg, out('logo', f), w, h);
    files.push(f);
  }
  const fav = {};
  for (const z of [16, 32, 48]) {
    const f = out('logo', 'favicon', `.favicon-${z}.png`);
    await svgToPng(kitSvgs()['favicon.svg'], f, z, z);
    fav[z] = fs.readFileSync(f);
    fs.rmSync(f);
  }
  files.push(write(out('logo', 'favicon', 'favicon.ico'), icoFromPngs([16, 32, 48].map((z) => ({ size: z, buf: fav[z] })))));
  files.push(write(out('logo', 'favicon', 'favicon.svg'), kitSvgs()['favicon.svg']));
  files.push(write(out('logo', 'favicon', 'site.webmanifest'), MANIFEST));
  copyKit();
  return files;
}

/** The copies outside brand/: the docs site (logo, favicons, fonts) and the README header. */
export const COPIES = [
  ['logo/lockup-light.svg', 'site/src/assets/brand/logo-light.svg'],
  ['logo/lockup-dark.svg', 'site/src/assets/brand/logo-dark.svg'],
  ['logo/mark.svg', 'site/src/assets/brand/mark.svg'],
  ['logo/favicon/favicon.svg', 'site/public/favicon.svg'],
  ['logo/favicon/favicon.ico', 'site/public/favicon.ico'],
  ['logo/favicon/apple-touch-icon.png', 'site/public/apple-touch-icon.png'],
  ['fonts/InstrumentSans-Variable.woff2', 'site/src/assets/brand/fonts/InstrumentSans-Variable.woff2'],
  ['fonts/DMMono-Regular.woff2', 'site/src/assets/brand/fonts/DMMono-Regular.woff2'],
  ['logo/lockup-light.svg', '.github/assets/lockup-light.svg'],
  ['logo/lockup-dark.svg', '.github/assets/lockup-dark.svg'],
];
function copyKit() {
  for (const [from, to] of COPIES) {
    fs.mkdirSync(rootOut(to, '..'), { recursive: true });
    fs.copyFileSync(out(from), rootOut(to));
  }
}

/** No Chrome: the kit SVGs equal what the sources give, every PNG exists, and every copy equals its source. */
export function checkKit() {
  const P = [];
  for (const [f, s] of Object.entries(kitSvgs())) if (!fs.existsSync(out('logo', f)) || fs.readFileSync(out('logo', f), 'utf8') !== s) P.push(`brand/logo/${f} is not what logo/src gives (run node build.mjs logo)`);
  for (const f of KIT_FILES()) if (!fs.existsSync(out('logo', f))) P.push(`brand/logo/${f} is missing (run node build.mjs logo)`);
  for (const [from, to] of COPIES) if (!fs.existsSync(rootOut(to)) || !fs.readFileSync(rootOut(to)).equals(fs.readFileSync(out(from)))) P.push(`${to} differs from brand/${from} (run node build.mjs logo)`);
  if (!/^M[\d. ]+Z$/.test(MARK_D)) P.push('logo/src/mark.svg: the mark is not one closed path');
  return P;
}
