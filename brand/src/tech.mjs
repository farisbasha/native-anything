// Technology layer: allow-list driven. A third-party logo is drawn ONLY when allowlist.json says decision "logo".
// Everything else is set as text with an original category glyph. Marks are never modified or merged into our logo.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BRAND, out, write, readJson, textPath, tokens } from './lib.mjs';

const require = createRequire(import.meta.url);
const si = require('simple-icons');
const K = tokens().color;
// Chip and tile colours on the Swiss palette: square, black and white, the hairline as the border.
const T = {
  ink: K.light.ink,
  'ink-on-dark': K.dark.ink,
  'panel-light': K.light.paper,
  'panel-dark': K.dark.paper,
  'panel-border-light': K.light.ink,
  'panel-border-dark': K.dark.ink,
  'bg-light': '#F2F2F2',
  'grid-dark': '#1A1A1A',
  'muted-light': K.light.mute,
  'muted-dark': K.dark.mute,
};
export const allow = readJson(out('tech', 'allowlist.json'));
export const entries = Object.fromEntries(allow.entries.map((e) => [e.id, e]));
const siKey = (slug) => `si${slug[0].toUpperCase()}${slug.slice(1)}`;
export const siIcon = (id) => (entries[id]?.simpleIconsSlug ? si[siKey(entries[id].simpleIconsSlug)] : null);

export const isLogo = (id) => entries[id]?.decision === 'logo' && (entries[id].source === 'official' ? !!entries[id].file : !!siIcon(id));

// Original category glyphs, 24 x 24, stroke only.
const GLYPH = {
  mobile: '<rect x="7" y="3" width="10" height="18" rx="2.6"/><path d="M10.5 18h3"/>',
  web: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M3 9.5h18"/><circle cx="6.4" cy="7" r=".6"/><circle cx="8.6" cy="7" r=".6"/>',
  backend: '<rect x="4" y="4" width="16" height="6.4" rx="2"/><rect x="4" y="13.6" width="16" height="6.4" rx="2"/><path d="M7.5 7.2h.01M7.5 16.8h.01M12 7.2h5M12 16.8h5"/>',
  db: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v11c0 1.7 3.1 3 7 3s7-1.3 7-3v-11M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  container: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  ci: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6 15.6 12 10 15.4z"/>',
  agent: '<path d="M12 3.5c.6 4.6 2.9 6.9 8.5 8.5-5.6 1.6-7.9 3.9-8.5 8.5-.6-4.6-2.9-6.9-8.5-8.5 5.6-1.6 7.9-3.9 8.5-8.5z"/>',
  lang: '<path d="m8.5 7.5-4.5 4.5 4.5 4.5M15.5 7.5l4.5 4.5-4.5 4.5M13.4 5.5l-2.8 13"/>',
  'native-ui': '<rect x="3.5" y="3.5" width="11.5" height="11.5" rx="3"/><rect x="9" y="9" width="11.5" height="11.5" rx="3"/>',
  meta: '<circle cx="12" cy="12" r="8"/>',
};
export const glyph = (cat, { size = 24, x = 0, y = 0, stroke = '#5B6382' } = {}) =>
  `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${GLYPH[cat] ?? GLYPH.meta}</g>`;

let gid = 0;
/** Artwork as { vb, inner, title, ratio }. Official files are read as shipped; ids are made unique per use. */
export function artwork(id) {
  const e = entries[id];
  if (e.source === 'official') {
    const raw = fs.readFileSync(out('tech', 'logos', e.file), 'utf8').replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->|<!DOCTYPE[\s\S]*?\]>/g, '');
    const m = /<svg\b([^>]*)>([\s\S]*)<\/svg>/.exec(raw);
    const vb = /viewBox="([^"]+)"/.exec(m[1])?.[1] ?? `0 0 ${/width="([\d.]+)"/.exec(m[1])?.[1]} ${/height="([\d.]+)"/.exec(m[1])?.[1]}`;
    const n = ++gid;
    const inner = m[2].replace(/\bid="([^"]+)"/g, `id="$1-g${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-g${n})`);
    const [, , w, h] = vb.split(/[ ,]+/).map(Number);
    return { vb, inner, title: e.name, ratio: w / h };
  }
  const ic = siIcon(id);
  return { vb: '0 0 24 24', inner: `<path fill="#${ic.hex}" d="${ic.path}"/>`, title: ic.title, ratio: 1 };
}

/** Logo on its white plate, centred in a box of `size`. Throws for any mark whose decision is not "logo". */
export function logoMark(id, { size = 44, x = 0, y = 0, plate = true } = {}) {
  if (!isLogo(id)) throw new Error(`tech logo "${id}" is not allow-listed as "logo" in brand/tech/allowlist.json`);
  const a = artwork(id);
  const inner = size * (a.ratio > 1.5 ? 0.84 : 0.62);
  const o = (size - inner) / 2;
  return `<g transform="translate(${x} ${y})">${plate ? `<rect width="${size}" height="${size}" fill="#fff" stroke="${T['panel-border-light']}" stroke-width="1"/>` : ''}<svg x="${o}" y="${o}" width="${inner}" height="${inner}" viewBox="${a.vb}" preserveAspectRatio="xMidYMid meet"><title>${a.title} logo</title>${a.inner}</svg></g>`;
}

/** A chip: icon slot + name. Returns { svg, width, height }. theme: 'light' | 'dark'. */
export function chip(id, { theme = 'light', h = 44, size = 15 } = {}) {
  const e = entries[id];
  if (!e) throw new Error(`unknown tech id ${id}`);
  const dark = theme === 'dark';
  const slot = h;
  const name = textPath(e.name, { fontKey: 'archivo-500', size, x: slot + 4, y: h / 2 + size * 0.36 });
  const w = Math.round(slot + 4 + name.width + 16);
  const fill = dark ? T['panel-dark'] : T['panel-light'];
  const border = dark ? T['panel-border-dark'] : T['panel-border-light'];
  const txt = dark ? T['ink-on-dark'] : T.ink;
  const icon = isLogo(id)
    ? logoMark(id, { size: h - 8, x: 4, y: 4 })
    : `<rect x="4" y="4" width="${h - 8}" height="${h - 8}" fill="${dark ? T['grid-dark'] : T['bg-light']}"/>${glyph(e.category, { size: (h - 8) * 0.6, x: 4 + (h - 8) * 0.2, y: 4 + (h - 8) * 0.2, stroke: dark ? T['muted-dark'] : T['muted-light'] })}`;
  return {
    width: w,
    height: h,
    svg: `<g><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="${fill}" stroke="${border}"/>${icon}<path fill="${txt}" d="${name.d}"/></g>`,
  };
}

/** A big tile for from / to slots on posters: official logo (if allowed) or the name set large on a glyph tile. */
export function tile(id, { theme = 'dark', size = 120, label = id } = {}) {
  const e = entries[id] ?? { id, name: label, category: 'meta', decision: 'text' };
  const dark = theme === 'dark';
  if (isLogo(id)) return `<g>${logoMark(id, { size })}</g>`;
  const fill = dark ? T['panel-dark'] : T['panel-light'];
  const border = dark ? T['panel-border-dark'] : T['panel-border-light'];
  const mute = dark ? T['muted-dark'] : T['muted-light'];
  const txt = dark ? T['ink-on-dark'] : T.ink;
  if (size < 64) return `<g><rect x=".5" y=".5" width="${size - 1}" height="${size - 1}" fill="${fill}" stroke="${border}"/>${glyph(e.category, { size: size * 0.52, x: size * 0.24, y: size * 0.24, stroke: txt })}</g>`;
  const fs = Math.max(9, e.name.length > 10 ? size * 0.12 : size * 0.15);
  const nm = textPath(e.name, { fontKey: 'archivo-700', size: fs, x: size / 2, y: size * 0.84, anchor: 'middle' });
  return `<g><rect x=".5" y=".5" width="${size - 1}" height="${size - 1}" fill="${fill}" stroke="${border}"/>${glyph(e.category, { size: size * 0.36, x: size * 0.32, y: size * 0.2, stroke: mute })}<path fill="${txt}" d="${nm.d}"/></g>`;
}

export const wrapSvg = (w, h, body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}${body}</svg>`;

export function writeTech() {
  const files = [];
  for (const e of allow.entries) {
    if (e.decision === 'logo' && e.source !== 'official') {
      const ic = siIcon(e.id);
      files.push(
        write(out('tech', 'logos', `${e.id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 24 24"><title>${ic.title}</title><path fill="#${ic.hex}" d="${ic.path}"/></svg>\n`),
      );
    }
    if (e.decision === 'meta') continue;
    for (const th of ['light', 'dark']) {
      const c = chip(e.id, { theme: th });
      files.push(write(out('tech', 'chips', `${e.id}-${th}.svg`), wrapSvg(c.width, c.height, c.svg)));
    }
  }
  return files;
}

/** Integrity: every shipped logo svg equals the simple-icons path byte for byte; every entry has url + date. */
export function checkTech() {
  const problems = [];
  if (allow.simpleIconsVersion !== JSON.parse(fs.readFileSync(path.join(BRAND, 'node_modules', 'simple-icons', 'package.json'), 'utf8')).version) problems.push('simple-icons version differs from allowlist.json');
  for (const e of allow.entries) {
    if (!/^https:\/\//.test(e.guidelineUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(e.checked) || !['logo', 'text', 'meta'].includes(e.decision) || !e.clause) problems.push(`${e.id}: incomplete allow-list entry`);
    if (e.decision === 'logo') {
      if (!e.clause || !e.source) problems.push(`${e.id}: logo needs a clause and a source`);
      const f = out('tech', 'logos', `${e.id}.svg`);
      if (e.source === 'official') {
        if (!fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== e.sha256) problems.push(`${e.id}: official file missing or changed (sha256 differs)`);
      } else {
        const ic = siIcon(e.id);
        if (!ic) problems.push(`${e.id}: simple-icons has no icon`);
        else if (!fs.existsSync(f) || !fs.readFileSync(f, 'utf8').includes(`d="${ic.path}"`)) problems.push(`${e.id}: logo file is not the unmodified simple-icons path`);
      }
    } else if (fs.existsSync(out('tech', 'logos', `${e.id}.svg`))) problems.push(`${e.id}: a logo file exists but the decision is ${e.decision}`);
  }
  return problems;
}
export { path };
