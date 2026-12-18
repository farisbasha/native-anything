// Technology layer, allow-list driven (brand/tech/allowlist.json). A third-party logo is drawn ONLY when its entry says
// decision "logo"; it is the owner's file (sha256 checked) or the simple-icons path as shipped, in its own colour, on a
// white plate, never recoloured, cropped, rotated or merged with our mark. Every other technology is its name, set as
// text, with an original category glyph. TRADEMARKS.md has the rules; THIRD-PARTY-LOGOS.md is generated from the list.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BRAND, out, readJson, write } from './lib.mjs';

const require = createRequire(import.meta.url);
const TRADEMARKS = path.join(BRAND, '..', 'TRADEMARKS.md');
const si = require('simple-icons');
export const allow = readJson(out('tech', 'allowlist.json'));
export const entries = Object.fromEntries(allow.entries.map((e) => [e.id, e]));
const siKey = (slug) => `si${slug[0].toUpperCase()}${slug.slice(1)}`;
export const siIcon = (id) => (entries[id]?.simpleIconsSlug ? si[siKey(entries[id].simpleIconsSlug)] : null);
export const isLogo = (id) => entries[id]?.decision === 'logo' && (entries[id].source === 'official' ? !!entries[id].file : !!siIcon(id));
export const nameOf = (id) => entries[id]?.name ?? id;

// Original category glyphs, 24 x 24, stroke only (ours, not anyone's logo).
const GLYPH = {
  mobile: '<rect x="7" y="3" width="10" height="18" rx="2.6"/><path d="M10.5 18h3"/>',
  web: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M3 9.5h18"/><circle cx="6.4" cy="7" r=".6"/><circle cx="8.6" cy="7" r=".6"/>',
  backend: '<rect x="4" y="4" width="16" height="6.4" rx="2"/><rect x="4" y="13.6" width="16" height="6.4" rx="2"/><path d="M7.5 7.2h.01M7.5 16.8h.01M12 7.2h5M12 16.8h5"/>',
  cms: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  db: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v11c0 1.7 3.1 3 7 3s7-1.3 7-3v-11M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  container: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  ci: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6 15.6 12 10 15.4z"/>',
  agent: '<path d="M12 3.5c.6 4.6 2.9 6.9 8.5 8.5-5.6 1.6-7.9 3.9-8.5 8.5-.6-4.6-2.9-6.9-8.5-8.5 5.6-1.6 7.9-3.9 8.5-8.5z"/>',
  lang: '<path d="m8.5 7.5-4.5 4.5 4.5 4.5M15.5 7.5l4.5 4.5-4.5 4.5M13.4 5.5l-2.8 13"/>',
  'native-ui': '<rect x="3.5" y="3.5" width="11.5" height="11.5" rx="3"/><rect x="9" y="9" width="11.5" height="11.5" rx="3"/>',
  meta: '<circle cx="12" cy="12" r="8"/>',
};
/** Our own category glyph as an inline SVG. */
export const glyph = (cat, { size = 24, stroke = 'currentColor' } = {}) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPH[cat] ?? GLYPH.meta}</svg>`;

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

/** The logo as an inline SVG of the given height (unmodified artwork). Throws unless the allow-list says "logo". */
export function logoSvg(id, { height = 40, maxWidth = Infinity, maxArea = Infinity } = {}) {
  if (!isLogo(id)) throw new Error(`tech logo "${id}" is not allow-listed as "logo" in brand/tech/allowlist.json`);
  const a = artwork(id);
  const h = Math.min(height, maxWidth / a.ratio, Math.sqrt(maxArea / a.ratio));
  return `<svg class="tl" role="img" aria-label="${a.title}" viewBox="${a.vb}" height="${h.toFixed(1)}" width="${(h * a.ratio).toFixed(1)}" preserveAspectRatio="xMidYMid meet">${a.inner}</svg>`;
}

/**
 * `cap` is the ink box of our mark on the same poster ({ h, w } in px): a third-party logo is never taller than our
 * mark and never covers a larger area (TRADEMARKS.md rule 4).
 * The technology slot used everywhere: a white plate holding the logo when it is allowed, otherwise our category
 * glyph; the name is always written beside it, so a slot reads the same whether or not a logo may be shown.
 */
export function techSlot(id, { size = 64, label, cap } = {}) {
  const e = entries[id] ?? { id, name: label ?? id, category: 'meta', decision: 'text' };
  const name = label ?? e.name;
  const inner = isLogo(id) ? logoSvg(id, { height: Math.min(Math.round(size * 0.6), cap?.h ?? Infinity), maxWidth: size * 0.74, maxArea: cap ? cap.h * cap.w : Infinity }) : glyph(e.category, { size: Math.round(size * 0.5), stroke: '#4B5A8A' });
  return `<span class="slot" data-tech="${id}" data-logo="${isLogo(id)}"><span class="plate" style="width:${size}px;height:${size}px">${inner}</span><span class="tn">${name}</span></span>`;
}

/** Write the simple-icons logo files the allow-list permits (unmodified paths). */
export function writeTech() {
  const files = [];
  for (const e of allow.entries) {
    if (e.decision === 'logo' && e.source !== 'official') {
      const ic = siIcon(e.id);
      files.push(write(out('tech', 'logos', `${e.id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 24 24"><title>${ic.title}</title><path fill="#${ic.hex}" d="${ic.path}"/></svg>\n`));
    }
  }
  write(out('THIRD-PARTY-LOGOS.md'), thirdPartyLogosMd());
  write(TRADEMARKS, withLegends(fs.readFileSync(TRADEMARKS, 'utf8')));
  return files;
}

/** brand/THIRD-PARTY-LOGOS.md, generated from the allow-list (one source). */
export function thirdPartyLogosMd() {
  const row = (e) => {
    const src =
      e.decision !== 'logo'
        ? 'name as text'
        : e.source === 'official'
          ? `owner's file [\`tech/logos/${e.file}\`](${e.officialUrl})`
          : `simple-icons ${allow.simpleIconsVersion} [\`${e.simpleIconsSlug}\`](https://github.com/simple-icons/simple-icons/blob/${allow.simpleIconsVersion}/icons/${e.simpleIconsSlug}.svg) (CC0 artwork)`;
    return `| ${e.name} | ${e.decision} | ${src} | [guideline](${e.guidelineUrl}) | ${e.checked} | ${(e.credit ?? '').replace(/\|/g, '\\|')} |`;
  };
  const list = allow.entries.filter((e) => e.decision !== 'meta');
  return [
    '# Third-party logos',
    '',
    'Generated from [`tech/allowlist.json`](tech/allowlist.json) by `node build.mjs tech`. Do not edit by hand.',
    '',
    'A logo appears on a poster, the README or the docs site only when its row says `logo`. Every other technology is its',
    'name, set as text, beside our own category glyph. The rules (unmodified artwork, own colours, white plate, never',
    'larger than our mark, no implied endorsement) are in [TRADEMARKS.md](../TRADEMARKS.md). Each entry in the allow-list',
    'also quotes the clause of the guideline it relies on.',
    '',
    '| Technology | Decision | Artwork | Guideline | Read on | Credit |',
    '| --- | --- | --- | --- | --- | --- |',
    ...list.map(row),
    '',
    '## Why, for decisions made after a closer reading',
    '',
    ...list.filter((e) => e.recheck || ['angular', 'rust', 'go', 'wordpress'].includes(e.id)).map((e) => `- **${e.name}** (${e.decision}, read ${e.checked}): ${e.recheck ?? `${e.reason} Clause: ${e.clause}`}`),
    '',
    `Logos drawn from simple-icons ${allow.simpleIconsVersion}: the artwork files are CC0; the marks themselves remain trademarks of their owners`,
    '(see the simple-icons [disclaimer](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md)).',
    '',
  ].join('\n');
}

/** Integrity: every shipped logo equals its source; every entry has a URL, a date and a clause; the list file is current. */
export function checkTech() {
  const problems = [];
  if (allow.simpleIconsVersion !== JSON.parse(fs.readFileSync(path.join(BRAND, 'node_modules', 'simple-icons', 'package.json'), 'utf8')).version) problems.push('simple-icons version differs from allowlist.json');
  for (const e of allow.entries) {
    if (!/^https:\/\//.test(e.guidelineUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(e.checked) || !['logo', 'text', 'meta'].includes(e.decision) || !e.clause) problems.push(`${e.id}: incomplete allow-list entry`);
    if (e.decision === 'logo') {
      if (!e.source) problems.push(`${e.id}: logo needs a source`);
      const f = out('tech', 'logos', `${e.source === 'official' ? e.file : `${e.id}.svg`}`);
      if (e.source === 'official') {
        if (!fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== e.sha256) problems.push(`${e.id}: official file missing or changed (sha256 differs)`);
      } else {
        const ic = siIcon(e.id);
        if (!ic) problems.push(`${e.id}: simple-icons has no icon`);
        else if (!fs.existsSync(f) || !fs.readFileSync(f, 'utf8').includes(`d="${ic.path}"`)) problems.push(`${e.id}: logo file is not the unmodified simple-icons path`);
      }
    } else if (fs.existsSync(out('tech', 'logos', `${e.id}.svg`))) problems.push(`${e.id}: a logo file exists but the decision is ${e.decision}`);
  }
  if (!fs.existsSync(out('THIRD-PARTY-LOGOS.md')) || fs.readFileSync(out('THIRD-PARTY-LOGOS.md'), 'utf8') !== thirdPartyLogosMd()) problems.push('brand/THIRD-PARTY-LOGOS.md is out of date (run node build.mjs tech)');
  for (const e of allow.entries) if (e.legend !== undefined && (typeof e.legend !== 'string' || e.legend.trim().length < 20)) problems.push(`${e.id}: legend must be the owner's wording, a full sentence`);
  const tm = fs.readFileSync(TRADEMARKS, 'utf8');
  if (tm !== withLegends(tm)) problems.push('TRADEMARKS.md legends block is out of date (run node build.mjs tech)');
  return problems;
}

/**
 * Legends: an allow-list entry may carry `legend`, the owner's own ownership and endorsement wording, which their guideline asks
 * for wherever the mark is shown. Returns the legends a rendered poster needs: entries with a legend whose mark it shows, as a
 * technology slot (`data-tech`) or by name in its text.
 */
export function legendsFor(html) {
  const text = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  return allow.entries
    .filter((e) => e.legend)
    .filter((e) => html.includes(`data-tech="${e.id}"`) || new RegExp(`\\b${e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text))
    .map((e) => e.legend);
}

/** The legends block of TRADEMARKS.md, generated from the allow-list (between the brand:legends markers). */
export function legendsBlock() {
  const rows = allow.entries.filter((e) => e.legend).map((e) => `| ${e.name} | ${e.owner} | ${e.legend} | [guideline](${e.guidelineUrl}) |`);
  return [
    '<!-- brand:legends:start (generated from brand/tech/allowlist.json by `node build.mjs tech`) -->',
    '| Mark | Owner | Legend shown on every poster that shows the mark | Source |',
    '|---|---|---|---|',
    ...rows,
    '<!-- brand:legends:end -->',
  ].join('\n');
}

/** TRADEMARKS.md with its legends block replaced (the block must exist, between the brand:legends markers). */
function withLegends(md) {
  const re = /<!-- brand:legends:start[\s\S]*?<!-- brand:legends:end -->/;
  if (!re.test(md)) throw new Error('TRADEMARKS.md has no brand:legends block');
  return md.replace(re, legendsBlock());
}
