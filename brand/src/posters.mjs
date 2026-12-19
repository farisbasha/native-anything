// Posters: HTML set in the brand fonts, rendered by headless Chrome. Every number comes from posters/facts.json (the
// proof ledger snapshot, see facts.mjs). Every poster is laid out for a 1280 x 640 canvas; other sizes render the same
// layout zoomed to the target width, with the height taken up by the flexible middle.
//
// The set covers every kind of migration (web frontend, backend and API, mobile, full-stack and CMS) plus the general
// poster, the GitHub social preview, one poster and one social card per pack, and the docs-site social cards.
// A row may claim a verdict ("N of N ... match") only for a pack the ledger counts as verified; `checkSpec` enforces it.
import { pathToFileURL } from 'node:url';
import { ROOT, fontUrl, readJson, tokens } from './lib.mjs';
import { LOCKUP_VIEWBOX, MARK_D, lockupInner } from './kit.mjs';
import { isLogo, legendsFor, nameOf, techSlot } from './tech.mjs';
import { JARGON } from '../../scripts/old-name-scan.mjs';
import { screen } from './illustrations.mjs';

const T = tokens();
const PLATE_INK = T.color.light.ink; // only for text drawn on the white technology plate, which is white in both themes
/** Poster themes (tokens.json "poster"): every poster is built in both from this one source, reading only these roles. */
export const THEME_NAMES = ['light', 'dark'];
const THEMES = T.poster;
let TH = THEMES.light;
let THEME = 'light';
/** Selects the theme for the posters composed next (the build sets it before each one). */
export function useTheme(name) {
  if (!THEME_NAMES.includes(name)) throw new Error(`no poster theme "${name}"`);
  TH = THEMES[name];
  THEME = name;
}
const themeVars = () =>
  `:root{--bg:${TH.bg};--ink:${TH.ink};--mute:${TH.mute};--line:${TH.line};--card:${TH.card};--card-line:${TH.cardLine};--plate-line:${TH.plateLine};--accent:${TH.accent};--accent-text:${TH.accentText};--frame-line:${TH.frameLine};--shadow:${TH.shadow};--bar:${TH.bar};--bar-dot:${TH.barDot};--url:${TH.url}}`;
export const TM_LINE = 'Logos are trademarks of their owners; no endorsement implied.';
export const REPO_URL = 'github.com/farisbasha/rewrite-anything';
/** Lockup height on the posters, and the ink box of our mark inside a lockup of height h (from the mark path: 60 of 64
 *  units tall, 56.6 wide, drawn at 0.78125 in the 64-unit lockup box). A third-party logo is capped by it. */
const LOCKUP_H = 40;
export const markInk = (h) => ({ h: (h * 60 * 0.78125) / 64 - 0.5, w: (h * 56.56 * 0.78125) / 64 - 0.5 });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => Number(n).toLocaleString('en-US');

// ---------------------------------------------------------------- page shell
const CSS = `
@font-face{font-family:Ins;src:url(${fontUrl(T.type.sans.file)}) format("woff2");font-weight:400 700;font-stretch:75% 100%}
@font-face{font-family:Dm;src:url(${fontUrl(T.type.mono.file)}) format("woff2")}
*{box-sizing:border-box;margin:0;padding:0}
html,body{overflow:hidden}
body{font-family:Ins,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;font-kerning:normal}
.cv{width:1280px;display:flex;flex-direction:column;padding:56px 64px 44px;position:relative}
.cv{background:var(--bg);color:var(--ink)}
.top{display:flex;align-items:center;justify-content:space-between;min-height:40px}
.lk{display:block;align-self:flex-start;flex:none}
.kind{font-size:19px;font-weight:500;letter-spacing:-.005em}
.kind{color:var(--mute)}
h1{font-weight:600;letter-spacing:-.028em;line-height:1.04;text-wrap:balance}
.sub{font-size:21px;line-height:1.35;letter-spacing:-.005em}
.sub{color:var(--mute)}
.foot{display:flex;justify-content:space-between;align-items:flex-end;gap:32px;font-size:14px;line-height:1.3}
.foot{color:var(--mute)}
.foot .tm{text-align:right;white-space:nowrap}
.foot:has(.lg){flex-wrap:wrap;row-gap:2px}
.foot .lg{flex-basis:100%;text-align:right;font-size:.8em}
.mid{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0}
code,.mono{font-family:Dm,monospace;font-feature-settings:"liga" 0}
/* technology slot: plate (logo or our glyph) + name */
.slot{display:inline-flex;align-items:center;gap:12px;white-space:nowrap}
.plate{display:inline-flex;align-items:center;justify-content:center;background:#fff;border-radius:${T.radius.tile}px;border:1px solid var(--plate-line);flex:none}
.tn{font-weight:640;letter-spacing:-.015em}
.arrow{flex:none;display:block}
/* rows on a white card */
.card{background:var(--card);border:1px solid var(--card-line);color:var(--ink);border-radius:${T.radius.panel}px;overflow:hidden}
.row{display:flex;align-items:center;gap:18px;padding:0 26px;border-top:1px solid var(--line)}
.row:first-child{border-top:0}
.pair{display:flex;align-items:center;gap:14px;flex:1;min-width:0}
.tos{display:flex;align-items:center;gap:20px;flex-wrap:nowrap}
.res{text-align:right;flex:none}
.res b{display:block;font-weight:620;letter-spacing:-.02em;color:var(--accent-text);font-variant-numeric:tabular-nums}
.res span{display:block;color:var(--mute)}
/* eight rows or more: each result on one line, number then words */
.card.dense .res b,.card.dense .res span{display:inline}
.card.dense .res span{margin-left:8px;font-size:14px!important}
.res.none b{color:var(--mute);font-weight:560}
`;

/** Height a footer legend takes (two lines at most), for layouts that size their rows from the space left over. */
const LEGEND_PX = 30;
const needsLegend = (ids, text = '') => legendsFor(ids.map((id) => `<i data-tech="${id}"></i>`).join('') + esc(text)).length > 0;

/** One page. `size` is the output size; the layout is 1280 wide and zoomed to fit. */
export function page(body, { w = 1280, h = 640 } = {}) {
  // an owner's legend (brand/tech/allowlist.json "legend") joins the trademark line on every poster that shows the mark
  const legends = legendsFor(body);
  if (legends.length)
    body = body.replace(`data-box="tm">${TM_LINE}</div>`, `data-box="tm">${TM_LINE}</div>${legends.map((l) => `<div class="lg" data-box="legend">${esc(l)}</div>`).join('')}`);
  const z = w / 1280;
  const ch = Math.round(h / z);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${themeVars()}${CSS}
html,body{width:${w}px;height:${h}px}
.cv{zoom:${z};height:${ch}px}
</style></head><body><div class="cv">${body}</div></body></html>`;
}

const lockup = (h = LOCKUP_H) => {
  const [, , vw, vh] = LOCKUP_VIEWBOX.split(' ').map(Number);
  const colours = [TH.mark, TH.type];
  return `<svg class="lk" data-box="lockup" role="img" aria-label="rewrite-anything" viewBox="${LOCKUP_VIEWBOX}" height="${h}" width="${((h * vw) / vh).toFixed(1)}">${lockupInner(...colours)}</svg>`;
};
const markSvg = (fill, size) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path fill="${fill}" fill-rule="evenodd" d="${MARK_D}"/></svg>`;
/** A two-way arrow: a migration can start on either side (some pairs are one-way today; the footer says so). */
const arrow2 = (color, w = 40) => `<svg class="arrow" viewBox="0 0 40 20" width="${w}" height="${(w * 20) / 40}" aria-hidden="true"><path d="M3 7h33M30 2l6 5-6 5M37 13H4M10 8l-6 5 6 5" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const arrow = (color, w = 34) => `<svg class="arrow" viewBox="0 0 34 16" width="${w}" height="${(w * 16) / 34}" aria-hidden="true"><path d="M1 8h29M23 2l7 6-7 6" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const top = (kind, h = LOCKUP_H) => `<div class="top">${lockup(h)}${kind ? `<div class="kind" data-box="kind">${esc(kind)}</div>` : ''}</div>`;
const foot = (left) => `<div class="foot"><div data-box="source">${left}</div><div class="tm" data-box="tm">${TM_LINE}</div></div>`;

// ---------------------------------------------------------------- the data the posters read
/** "driftnote" -> "Driftnote"; the generic first entry stays lower case. */
const appName = (n) => (/ /.test(n) ? n : n[0].toUpperCase() + n.slice(1));
const UNIT_WORD = { checks: 'checks', states: 'page states', screens: 'screens' };
/** The result cell of a row: a verdict for a verified pack, otherwise the honest status. Returns { html, claim }. */
/** Distinct applications of a pack: a web and an API proof of one application are two ledger entries, not two applications. */
const appCount = (p) => new Set((p.applications ?? []).map((a) => a.name)).size;

function result(f, id, { size = 30 } = {}) {
  const p = f.packs[id];
  if (!p) return { claim: false, html: `<div class="res none" data-box="res-${id}"><b style="font-size:${size * 0.72}px">No proof yet</b><span style="font-size:15px">pack in progress</span></div>` };
  if (!p.verdict) return { claim: false, html: `<div class="res none" data-box="res-${id}"><b style="font-size:${size * 0.72}px">Experimental</b><span style="font-size:15px">not verified yet</span></div>` };
  const v = p.verdict;
  const apps = appCount(p) > 1 ? ` on the first of ${appCount(p)} applications` : '';
  return {
    claim: true,
    html: `<div class="res" data-box="res-${id}"><b style="font-size:${size}px">${fmt(v.pass)} of ${fmt(v.total)}</b><span style="font-size:15px">${UNIT_WORD[p.unit] ?? p.unit} match${apps}</span></div>`,
  };
}

/** Migration kinds. A row is one from-technology to one or more targets; `packs` lists the packs the row stands for. */
export const KINDS = [
  {
    id: 'web-frontend',
    kind: 'Web frontend',
    head: 'Move a web frontend. Keep every page the same.',
    sub: 'Each page state of the original and the port, compared in the same browser.',
    rows: [
      { from: 'vue', to: ['react'], packs: ['vue-to-react'] },
      { from: 'vue', fromLabel: 'Vue 2', to: ['vue'], toLabels: ['Vue 3'], packs: ['vue2-to-vue3'] },
      { from: 'angular', to: ['react'], packs: ['angular-to-react'] },
      { from: 'angularjs', fromLabel: 'AngularJS', to: ['react'], packs: ['angularjs-to-react'] },
      { from: 'angularjs', fromLabel: 'AngularJS', to: ['angular'], packs: ['angularjs-to-angular'] },
      { from: 'jquery', fromLabel: 'jQuery', to: ['react'], packs: ['jquery-to-react'] },
      { from: 'backbone', fromLabel: 'Backbone.js', to: ['react'], packs: ['backbone-to-react'] },
      { from: 'react', fromLabel: 'React (Vite)', to: ['nextjs'], packs: ['react-vite-to-nextjs'] },
      { from: 'gatsby', to: ['nextjs'], packs: ['gatsby-to-nextjs'] },
      { from: 'react', fromLabel: 'Create React App', to: ['vite'], toLabels: ['Vite'], packs: ['cra-to-vite'] },
      { from: 'nuxt', fromLabel: 'Nuxt 2', to: ['nuxt'], toLabels: ['Nuxt 3'], packs: ['nuxt2-to-nuxt3'] },
    ],
  },
  {
    id: 'backend-node',
    kind: 'Backend and API',
    head: 'Change the server framework. Keep every answer.',
    sub: 'The same requests on the old and the new server: responses, database rows and access rules.',
    rows: [
      { from: 'express', to: ['fastify', 'hono', 'nestjs'], packs: ['express-to-fastify', 'express-to-hono', 'express-to-nestjs'], each: true },
      { from: 'nextjs', fromLabel: 'Next.js API', to: ['express', 'fastify', 'hono'], packs: ['nextjs-api-to-express', 'nextjs-api-to-fastify', 'nextjs-api-to-hono'], each: true },
    ],
  },
  {
    id: 'backend-languages',
    kind: 'Backend and API',
    head: 'Change the language under your API.',
    sub: 'Python, PHP, Java and Ruby backends rewritten, every request replayed on both.',
    rows: [
      { from: 'django', to: ['express', 'fastapi'], packs: ['django-to-express', 'django-to-fastapi'], each: true },
      { from: 'flask', to: ['fastapi'], packs: ['flask-to-fastapi'] },
      { from: 'laravel', to: ['express'], packs: ['laravel-to-express'] },
      { from: 'spring-boot', to: ['nestjs'], packs: ['spring-to-nestjs'] },
      { from: 'spring-boot', to: ['kotlin'], toLabels: ['Kotlin (Ktor)'], packs: ['spring-to-ktor'] },
      { from: 'rails', to: ['express'], packs: ['rails-to-express'] },
    ],
  },
  {
    id: 'backend-rust-go',
    kind: 'Backend and API',
    head: 'Move your API to Rust or Go.',
    sub: 'The same requests replayed on the original and the compiled port: responses, database rows and access rules.',
    rows: [
      { from: 'express', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['express-to-axum'] },
      { from: 'express', to: ['go'], packs: ['express-to-go'] },
      { from: 'spring-boot', to: ['go'], packs: ['spring-to-go'] },
      { from: 'laravel', to: ['go'], packs: ['laravel-to-go'] },
      { from: 'django', to: ['go'], packs: ['django-to-go'] },
      { from: 'rails', to: ['go'], packs: ['rails-to-go'] },
      { from: 'spring-boot', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['spring-to-axum'] },
      { from: 'django', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['django-to-axum'] },
      { from: 'flask', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['flask-to-axum'] },
      { from: 'laravel', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['laravel-to-axum'] },
      { from: 'rails', to: ['rust'], toLabels: ['Rust (Axum)'], packs: ['rails-to-axum'] },
    ],
  },
  {
    id: 'mobile',
    kind: 'Mobile',
    head: 'Mobile applications, rewritten screen by screen.',
    sub: 'Every screen captured on iPhone and Android and compared with the original.',
    rows: [
      { from: 'expo', to: ['swiftui'], packs: ['expo-to-swiftui'] },
      { from: 'expo', to: ['jetpack-compose'], packs: ['expo-to-compose'] },
      { from: 'android', fromLabel: 'Android Views', to: ['jetpack-compose'], packs: ['android-views-to-compose'] },
      { from: 'expo', to: ['flutter'], packs: ['expo-to-flutter'] },
      { from: 'flutter', to: ['expo'], packs: ['flutter-to-expo'] },
      { from: 'react-native', fromLabel: 'React Native (bare)', to: ['expo'], packs: ['react-native-to-expo'] },
    ],
  },
  {
    id: 'fullstack-cms',
    kind: 'Full-stack and CMS',
    head: 'Move a full-stack application. Keep every page.',
    sub: 'Symfony and CodeIgniter® to Laravel are proved.',
    rows: [
      { from: 'nextjs', to: ['laravel'], packs: ['nextjs-to-laravel'] },
      { from: 'symfony', to: ['laravel'], packs: ['symfony-to-laravel'] },
      { from: 'codeigniter', fromLabel: 'CodeIgniter®', to: ['laravel'], packs: ['codeigniter-to-laravel'] },
      { from: 'wordpress', to: ['nextjs'], packs: ['wordpress-to-nextjs'] },
    ],
  },
];

/** A row's result: one verdict when all its packs share it ("each"), else the single pack's. */
function rowResult(f, r, size) {
  const rs = r.packs.map((id) => result(f, id, { size }));
  if (rs.length === 1) return rs[0];
  const vs = r.packs.map((id) => f.packs[id]?.verdict);
  // none verified: one "experimental" result for the row, not one per pack (three would not fit beside three logos)
  if (vs.every((v) => !v)) return { claim: false, html: rs[0].html };
  const same = vs.every((v) => v && v.pass === vs[0].pass && v.total === vs[0].total);
  if (!same) return { claim: false, html: rs.map((x) => x.html).join('') };
  const p = f.packs[r.packs[0]];
  return {
    claim: true,
    html: `<div class="res" data-box="res-${r.packs[0]}"><b style="font-size:${size}px">${fmt(vs[0].pass)} of ${fmt(vs[0].total)}</b><span style="font-size:15px">${UNIT_WORD[p.unit]} match, each</span></div>`,
  };
}

const slot = (id, size, label, lockupH = LOCKUP_H) => techSlot(id, { size, label, cap: markInk(lockupH) });

/** The kind poster and what it claims (for the checks). */
export function kindPoster(k, f, size = { w: 1280, h: 640 }) {
  const n = k.rows.length;
  const plate = n >= 11 ? 21 : n >= 10 ? 23 : n >= 9 ? 25 : n >= 8 ? 27 : n >= 7 ? 30 : n >= 6 ? 34 : n >= 5 ? 40 : n >= 4 ? 44 : n >= 3 ? 50 : 60;
  const name = n >= 11 ? 13 : n >= 9 ? 14 : n >= 8 ? 15 : n >= 7 ? 16 : n >= 6 ? 17 : n >= 5 ? 19 : 22;
  // six or seven rows take about the height of five, nine the height of eight, ten and eleven the height of nine, so the card still fits the
  // launch sizes (1200 x 627)
  const base = n >= 11 ? 26 : n >= 10 ? 29 : n >= 9 ? 32 : n >= 8 ? 36 : n >= 7 ? 45 : n >= 6 ? 52 : n >= 5 ? 62 : n >= 4 ? 70 : n >= 3 ? 82 : 100;
  // a footer legend (an owner's wording) takes LEGEND_PX: the rows give it up between them
  const legend = needsLegend(k.rows.flatMap((r) => [r.from, ...r.to]), `${k.head} ${k.sub}`);
  const rowH = legend ? base - Math.ceil(LEGEND_PX / n) : base;
  const claims = [];
  const rows = k.rows
    .map((r) => {
      const res = rowResult(f, r, n >= 11 ? 16 : n >= 10 ? 17 : n >= 9 ? 18 : n >= 8 ? 19 : n >= 7 ? 21 : n >= 6 ? 23 : n >= 5 ? 26 : 32);
      for (const id of r.packs) claims.push({ pack: id, claim: res.claim });
      const tos = r.to.map((t, i) => slot(t, plate, r.toLabels?.[i])).join('');
      return `<div class="row" style="height:${rowH}px;font-size:${name}px"><div class="pair" data-box="pair-${r.packs[0]}">${slot(r.from, plate, r.fromLabel)}${arrow(TH.mute, 30)}<div class="tos">${tos}</div></div>${res.html}</div>`;
    })
    .join('');
  const runs = [...new Set(k.rows.flatMap((r) => r.packs.map((id) => f.packs[id]?.run?.date).filter(Boolean)))].sort();
  const src = runs.length ? `From the proof ledger: attested runs, ${runs.at(-1) === runs[0] ? runs[0] : `${runs[0]} to ${runs.at(-1)}`}.` : 'No proof runs yet.';
  const body = `${top(k.kind)}
<div class="mid" style="padding:26px 0 22px">
<h1 data-box="head" style="font-size:${n >= 4 ? 50 : 56}px">${esc(k.head)}</h1>
<p class="sub" data-box="sub" style="margin:12px 0 ${n >= 4 ? 22 : 28}px">${esc(k.sub)}</p>
<div class="card${n >= 8 ? ' dense' : ''}" data-box="card">${rows}</div>
</div>${foot(src)}`;
  return { html: page(body, { ...size }), claims, text: [k.head, k.sub] };
}

/** Overview rows whose names do not fit a column: "Android" alone would hide that the original is Android Views. */
const OVERVIEW_LABELS = {
  'android-views-to-compose': { from: 'Android Views', to: 'Compose' },
  // the owner's guideline asks for the registration symbol (brand/tech/allowlist.json)
  'codeigniter-to-laravel': { from: 'CodeIgniter®' },
  // the Rust column is the narrowest; "experimental" needs the room the long names take
  'rails-to-axum': { from: 'Rails', to: 'Axum' },
};

/** The overview: every verified migration by kind, in one poster. */
export function overviewPoster(f, size = { w: 1280, h: 640 }) {
  const claims = [];
  // the two tallest columns share a grid row, so the grid is as short as it can be
  const GROUPS = [
    [
      ['Web frontend', ['vue-to-react', 'vue2-to-vue3', 'angular-to-react', 'angularjs-to-react', 'angularjs-to-angular', 'jquery-to-react', 'backbone-to-react', 'react-vite-to-nextjs', 'gatsby-to-nextjs', 'cra-to-vite', 'nuxt2-to-nuxt3']],
      ['Backend and API', ['express-to-fastify', 'express-to-hono', 'express-to-nestjs', 'nextjs-api-to-express', 'nextjs-api-to-fastify', 'nextjs-api-to-hono', 'spring-to-ktor']],
      ['Backend, to Rust and Go', ['express-to-axum', 'spring-to-axum', 'django-to-axum', 'flask-to-axum', 'laravel-to-axum', 'rails-to-axum', 'express-to-go', 'spring-to-go', 'laravel-to-go', 'django-to-go', 'rails-to-go']],
    ],
    [
      ['Mobile', ['expo-to-swiftui', 'expo-to-compose', 'expo-to-flutter', 'flutter-to-expo', 'android-views-to-compose']],
      ['Full-stack and CMS', ['nextjs-to-laravel', 'symfony-to-laravel', 'wordpress-to-nextjs', 'codeigniter-to-laravel']],
      ['Backend, other languages', ['django-to-express', 'django-to-fastapi', 'flask-to-fastapi', 'laravel-to-express', 'spring-to-nestjs', 'rails-to-express']],
    ],
  ];
  // The row height comes from the tallest column of each grid row and the canvas height (the layout is 1280 wide, zoomed),
  // so a longer column shrinks every row instead of pushing the grid over the headline or the footer.
  const canvasH = Math.round(size.h / (size.w / 1280));
  const tallest = GROUPS.reduce((n, g) => n + Math.max(...g.map(([, ids]) => ids.length)), 0);
  const legend = needsLegend(GROUPS.flat().flatMap(([, ids]) => ids.flatMap((id) => [f.packs[id]?.fromTech, f.packs[id]?.toTech].filter(Boolean))));
  const CHROME = 343 + (legend ? LEGEND_PX : 0); // padding, lockup, headline, gaps, footer (and a legend) and the two columns' headings, in px
  // rows fit the canvas (down to 18 px for a tall column or a footer legend; the text is a fixed 15 px). When 18 px rows leave no
  // spare pixel (ten web packs next to the CodeIgniter legend; CHROME is an estimate), the gaps around the grid give up the difference.
  // With seventeen rows or more (eleven web packs) 18 px rows no longer fit even then: they go down to 17 px, which still holds the
  // 16 px line of the tight layout.
  const fit = Math.floor((canvasH - CHROME) / tallest);
  const rowH = Math.max(tallest >= 17 ? 17 : 18, Math.min(28, fit));
  const tight = fit < 19;
  const plate = rowH - 4;
  const verified = Object.values(f.packs).filter((p) => p.verdict).length;
  const line = (id) => {
    const p = f.packs[id];
    const r = result(f, id);
    claims.push({ pack: id, claim: r.claim });
    const num = r.claim ? `<b class="n">${fmt(p.verdict.pass)}/${fmt(p.verdict.total)}</b>` : `<b class="n none">${p ? 'experimental' : 'no proof yet'}</b>`;
    const short = (name) => (name && name.length <= 12 ? name : undefined);
    // a row that needs its own words to fit the column (OVERVIEW_LABELS)
    const own = OVERVIEW_LABELS[id] ?? {};
    return `<li data-box="ov-${id}">${slot(p?.fromTech ?? id.split('-to-')[0], plate, own.from ?? short(p?.from))}<span class="to">to</span>${slot(p?.toTech ?? id.split('-to-')[1], plate, own.to ?? short(p?.to))}${num}</li>`;
  };
  const col = (title, ids) => `<div class="col"><h2>${esc(title)}</h2><ul>${ids.map(line).join('')}</ul></div>`;
  const body = `<style>
.ov{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:${tight ? 10 : 20}px ${20}px;margin-top:${tight ? 8 : 18}px}
.col{background:var(--card);border:1px solid var(--card-line);border-radius:${T.radius.panel}px;padding:12px 18px 6px;color:var(--ink)}
.col h2{font-size:14px;font-weight:600;color:var(--mute);letter-spacing:0;margin-bottom:2px}
.col ul{list-style:none}
.col li{display:flex;align-items:center;gap:7px;height:${rowH}px;border-top:1px solid var(--line);font-size:15px${tight ? ';line-height:16px' : ''}}
.col li:first-child{border-top:0}
.col .plate{border-radius:7px}
.col .slot{gap:7px}
.col .to{color:var(--mute);font-size:14px}
.col .n{margin-left:auto;font-weight:620;color:var(--accent-text);font-variant-numeric:tabular-nums;font-size:15.5px}
.col .n.none{color:var(--mute);font-weight:500;font-size:14px}
.col h2+ul{margin-bottom:8px}
</style>${top('Migrations')}
<div class="mid" style="padding:14px 0 14px">
<h1 data-box="head" style="font-size:42px">${verified} verified migrations, from web to mobile.</h1>
<div class="ov" data-box="grid">
${GROUPS[0].map(([t, ids]) => col(t, ids)).join('\n')}
</div>
<div class="ov" style="margin-top:10px">
${GROUPS[1].map(([t, ids]) => col(t, ids)).join('\n')}
</div>
</div>${foot('Numbers are checks, page states or screens that match, from attested runs in the proof ledger.')}`;
  return { html: page(body, { ...size }), claims, text: [] };
}

/** The general poster (white): the tagline and the mark. */
export function generalPoster(size = { w: 1280, h: 640 }) {
  const body = `<div style="display:flex;flex:1;gap:40px;min-height:0">
<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between">
${lockup(38)}
<h1 data-box="head" style="font-size:92px;line-height:.98;letter-spacing:-.034em">Rewrite any application. Prove nothing changed.</h1>
<p style="font-size:22px;color:var(--mute)" data-box="url">${REPO_URL}</p>
</div>
<div style="width:440px;display:flex;align-items:center;justify-content:center" data-box="mark">${markSvg(TH.mark, 420)}</div>
</div>
<div class="foot" style="justify-content:flex-end;margin-top:8px;font-size:13px"><div class="tm" data-box="tm">${TM_LINE}</div></div>`;
  return { html: page(body, { ...size }), claims: [], text: ['Rewrite any application. Prove nothing changed.'] };
}

/** The GitHub social preview (blue): lockup, tagline, the first command. */
export function socialPoster(size = { w: 1280, h: 640 }) {
  const [, , vw, vh] = LOCKUP_VIEWBOX.split(' ').map(Number);
  const body = `<div class="mid" style="justify-content:center;padding-left:8px">
<svg data-box="lockup" role="img" aria-label="rewrite-anything" viewBox="${LOCKUP_VIEWBOX}" height="104" width="${((104 * vw) / vh).toFixed(1)}">${lockupInner(TH.mark, TH.type)}</svg>
<p data-box="tag" style="font-size:40px;letter-spacing:-.02em;margin-top:40px;color:var(--mute)">Rewrite any application. Prove nothing changed.</p>
<p class="mono" data-box="cmd" style="font-size:26px;margin-top:64px;color:var(--mute)">npx rewrite-anything assess</p>
</div>
<div class="foot" style="justify-content:flex-end;font-size:13px"><div class="tm" data-box="tm">${TM_LINE}</div></div>`;
  return { html: page(body, { ...size }), claims: [], text: ['Rewrite any application. Prove nothing changed.'] };
}

/** One pack: its two technologies, the verdict (verified only) and what was compared. */
export function packPoster(id, f, size = { w: 1280, h: 640 }, override) {
  const p = override ?? f.packs[id];
  const verified = !!p.verdict;
  const v = p.verdict;
  const unit = UNIT_WORD[p.unit] ?? p.unit;
  let stats = [];
  if (verified && p.counts)
    stats = [
      [p.counts.request, 'requests'],
      [p.counts.probe, 'edge cases'],
      [p.counts.access, 'access rules'],
      [p.counts.db, 'database tables'],
    ];
  else if (verified)
    stats = [
      ...p.applications.map((a) => [a.pass != null ? `${a.pass} of ${a.total}` : a.result, `${unit}, ${appName(a.name)}`]),
      [v.waivers || 'none', v.waivers === 1 ? 'waiver, listed' : 'waivers'],
    ].slice(0, 4);
  const verdictLine = verified ? `${fmt(v.pass)} of ${fmt(v.total)} ${unit} match${appCount(p) > 1 ? ', first application' : v.waivers ? '' : ', no waivers'}` : 'Experimental: not verified in the proof ledger yet, so no result is claimed.';
  const kind = verified ? 'Verified migration' : 'Experimental migration';
  const src = verified ? `Run ${p.run.id}, ${p.run.date}${appCount(p) > 1 ? `. Proven on ${appCount(p)} applications.` : '.'}` : REPO_URL;
  const plate = 72;
  const LH = 52;
  const body = `<style>
.pk .slot .plate{border:0}
.pk .tn{font-size:24px;color:var(--ink);font-weight:600}
.st{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:36px}
.st div{border-top:2px solid var(--accent);padding-top:14px}
.st b{display:block;font-size:44px;font-weight:620;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
.st span{display:block;font-size:19px;margin-top:6px;color:var(--mute)}
</style>${top(kind, LH)}
<div class="mid pk" style="padding:14px 0 14px">
<div style="display:flex;align-items:center;gap:22px" data-box="pair">${slot(p.fromTech ?? 'meta', plate, p.from, LH)}${arrow(TH.ink, 40)}${slot(p.toTech ?? 'meta', plate, p.to, LH)}</div>
<h1 data-box="head" style="font-size:${(p.from + p.to).length > 22 ? 70 : 82}px;margin-top:26px">${esc(p.from)} to ${esc(p.to)}</h1>
<p data-box="verdict" style="font-size:${verified ? 38 : 28}px;font-weight:500;letter-spacing:-.022em;color:var(--mute);margin-top:12px">${esc(verdictLine)}</p>
${stats.length ? `<div class="st" style="margin-top:34px" data-box="stats">${stats.map(([n, l]) => `<div><b>${typeof n === 'number' ? fmt(n) : esc(n)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
</div>${foot(esc(src))}`;
  return { html: page(body, { ...size }), claims: [{ pack: id, claim: verified }], text: [verdictLine] };
}

/** A docs-site social card (white): a section's two-line headline and its sub line. */
export function ogCard(o, size = { w: 1200, h: 630 }) {
  const body = `<div style="display:flex;flex:1;gap:24px;min-height:0">
<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between">
${lockup(36)}
<div><h1 data-box="head" style="font-size:76px">${o.head.map(esc).join('<br>')}</h1>
<p class="sub" data-box="sub" style="margin-top:22px;font-size:26px;max-width:30ch">${esc(o.sub)}</p></div>
<div></div>
</div>
<div style="width:250px;display:flex;align-items:flex-start;justify-content:flex-end" data-box="mark">${markSvg(TH.mark, 210)}</div>
</div>
<div class="foot" style="justify-content:flex-end;font-size:13px"><div class="tm" data-box="tm">${TM_LINE}</div></div>`;
  return { html: page(body, { ...size }), claims: [], text: [...o.head, o.sub] };
}

// ---------------------------------------------------------------- rules every poster passes (no Chrome needed)
const VERDICT_WORDS = /\b(match(es)?|looks? the same|works? the same|identical)\b/i;
/**
 * Names of real products that contain the word "App". They are proper names, not our wording, so the "app" rule reads the text
 * without them: exact, case-sensitive matches only, so "app" and "App" in any other words still fail.
 */
export const APP_PROPER_NAMES = ['Create React App', 'App Router'];
const withoutProperNames = (text) => APP_PROPER_NAMES.reduce((t, n) => t.split(n).join(' '), text);
const BANNED = [
  [/\bA\.?I\b|artificial intelligence|\bLLMs?\b|\bGPT\b|\bmodel-written\b/i, 'mentions AI'],
  [/\bapps?\b/i, 'says "app" (posters say "application")', withoutProperNames],
  [JARGON, 'uses the jargon word scripts/old-name-scan.mjs bans'],
  [/coming soon/i, 'says "coming soon"'],
];
/** Visible text of a poster's HTML (tags, styles and SVG removed). */
export const visibleText = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Problems with one composed poster: claims for unverified packs, verdict words without a claim, banned words. */
export function checkSpec(name, c, verified) {
  const P = [];
  for (const x of c.claims) if (x.claim && !verified.includes(x.pack)) P.push(`${name}: claims a verdict for ${x.pack}, which is not verified in the proof ledger (brand/posters/pack-status.json)`);
  if (c.claims.length && c.claims.every((x) => !x.claim) && VERDICT_WORDS.test(visibleText(c.html))) P.push(`${name}: uses verdict wording but claims no verified pack`);
  const text = visibleText(c.html);
  for (const [re, why, prep] of BANNED) {
    const t = prep ? prep(text) : text;
    if (re.test(t)) P.push(`${name}: ${why}: "${t.match(re)[0]}"`);
  }
  if (!text.includes(TM_LINE)) P.push(`${name}: the trademark line is missing`);
  for (const l of legendsFor(c.html)) if (!text.includes(l)) P.push(`${name}: shows a mark whose owner asks for a legend, and the legend is missing: "${l.slice(0, 60)}…"`);
  return P;
}

// ---------------------------------------------------------------- hero posters: real captures from our proofs
// A hero shows one screen of an application we proved, the original next to the port, in plain frames, with the number
// from the ledger snapshot. The captures are committed files (captures.json lists each one, where it came from and the
// application's licence); nothing on a capture hero is drawn. The build reads the per-screen metric from the committed
// report. Drawn applications go on the illustrated posters below, which never carry a run's result.

export const CAPTURES = () => readJson(new URL('../captures.json', import.meta.url));
const capUrl = (rel) => pathToFileURL(`${ROOT}/${rel}`).href;

const heroCss = `
.hero{display:flex;gap:44px;flex:1;min-height:0}
.hl{width:500px;flex:none;display:flex;flex-direction:column}
.hl h1{font-size:48px;margin-top:34px}
.hl .v{font-size:30px;font-weight:560;letter-spacing:-.02em;color:var(--ink);margin-top:20px;line-height:1.15}
.hl .v small{display:block;font-size:18px;font-weight:400;color:var(--mute);margin-top:6px;letter-spacing:0}
.hl .sub{font-size:17px;margin-top:auto;padding-bottom:4px}
.hr{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:28px;min-width:0}
.dev{display:flex;flex-direction:column;align-items:center;gap:10px}
.dev .lab{font-size:15px;color:var(--ink);font-weight:560;white-space:nowrap;line-height:20px}
.dev .lab span{color:var(--mute);font-weight:400}
.phone{background:#0B1020;border-radius:36px;padding:8px;box-shadow:0 0 0 1px var(--frame-line),var(--shadow)}
.phone img{display:block;border-radius:29px}
.browser{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px var(--frame-line),var(--shadow)}
.browser .bar{height:26px;background:#E8ECF6;display:flex;align-items:center;gap:6px;padding:0 10px}
.browser .bar i{width:9px;height:9px;border-radius:50%;background:#C3CBE3;display:block}
.browser img{display:block}
.cv>.foot{margin-top:16px}
`;
const devLabel = (name, role) => `<div class="lab" data-box="label-${name}">${esc(name)} <span>${esc(role)}</span></div>`;

/** Mobile hero: the same screen of a proved application, original and port, in two plain phone frames. */
export function heroMobile(f, size = { w: 1280, h: 640 }) {
  const c = CAPTURES().mobile;
  const p = f.packs[c.pack];
  const app = p?.applications.find((a) => a.name === c.application);
  const claim = !!(p?.verdict && app?.result === 'pass');
  const metric = readJson(`${ROOT}/${c.report}`).results.find((r) => r.id === c.screen)?.metrics?.inkMatch;
  const H = 452;
  const W = Math.round((H * c.width) / c.height);
  const body = `<style>${heroCss}</style>
<div class="hero">
<div class="hl">${lockup()}<h1 data-box="head">${esc(c.head)}</h1>
<p class="v" data-box="verdict">${claim ? `${app.pass} of ${app.total} screens match<small>${esc(c.screen)} screen: ${metric}% of drawn pixels match</small>` : 'Not verified yet'}</p>
<p class="sub" data-box="sub">${esc(c.sub)}</p></div>
<div class="hr" data-box="devices">
<div class="dev"><div class="phone"><img src="${capUrl(c.original)}" width="${W}" height="${H}" alt=""></div>${devLabel(c.originalName, 'original')}</div>
<div class="dev"><div class="phone"><img src="${capUrl(c.port)}" width="${W}" height="${H}" alt=""></div>${devLabel(c.portName, 'port')}</div>
</div></div>${foot(esc(`${c.credit}. Captured in run ${c.captureRun}; result from the proof ledger.`))}`;
  return { html: page(body, { ...size }), claims: [{ pack: c.pack, claim }], text: [c.head] };
}

// ---------------------------------------------------------------- illustrated posters: invented applications
// An illustrated poster shows an invented application (src/illustrations.mjs), split down the middle: the left half is
// labelled with an old stack and the right half with a new one, to show what a rewrite keeps. It is a drawing, not a
// capture, so it is labelled "Illustration" and carries only totals from the proof ledger, never one run's result. The
// labelled pair is a verified pack, so the poster never shows a migration we have not proved.

export const ILLUSTRATED = [
  {
    id: 'web',
    file: 'hero/web',
    screen: 'web',
    kind: 'Web frontend',
    from: 'angular',
    to: 'react',
    pack: 'angular-to-react',
    head: 'Your web application, on a new framework.',
    sub: 'Every page state of the original and the rewrite is compared in the same browser, pixel by pixel.',
    host: 'halyard.example/cash',
  },
  {
    id: 'mobile',
    file: 'hero/mobile-illustrated',
    screen: 'mobile',
    kind: 'Mobile',
    from: 'expo',
    to: 'flutter',
    pack: 'expo-to-flutter',
    head: 'Your mobile application, on a new platform.',
    sub: 'Every screen of the original and the rewrite is captured on iPhone and Android and compared.',
  },
  {
    id: 'fullstack',
    file: 'hero/fullstack',
    screen: 'commerce',
    kind: 'Full-stack and CMS',
    from: 'symfony',
    to: 'laravel',
    // an illustrated poster claims its pair's verdict, so it names a verified pair (nextjs-to-laravel is experimental, #638)
    pack: 'symfony-to-laravel',
    head: 'Your shop or CMS, moved to a new stack.',
    sub: 'Every page, form and request of the original and the rewrite is compared, down to the database rows.',
    host: 'admin.marrowandoak.example/products/alder',
  },
  {
    id: 'backend',
    file: 'hero/backend',
    screen: 'backend',
    kind: 'Backend and API',
    from: 'spring-boot',
    to: 'rust',
    toLabel: 'Rust (Axum)',
    pack: 'spring-to-axum',
    head: 'Your API, rewritten in Rust or Go.',
    sub: 'The same requests are replayed on the old and the new server: responses, database rows and access rules.',
    host: 'switchyard.example/tollgate/payments',
  },
];
export const ILLUSTRATION_NOTE = 'Illustration: an invented application, drawn for this poster. Counts from the proof ledger.';

const illCss = `
.il{display:flex;gap:40px;flex:1;min-height:0}
.il-l{width:404px;flex:none;display:flex;flex-direction:column}
.il-l .kind{margin-top:30px;color:var(--mute);font-size:17px}
.il-l h1{font-size:46px;margin-top:8px}
.il-l .v{font-size:27px;font-weight:600;letter-spacing:-.02em;color:var(--ink);margin-top:22px;line-height:1.15}
.il-l .v small{display:block;font-size:16.5px;font-weight:400;color:var(--mute);margin-top:6px;letter-spacing:0;line-height:1.35}
.il-l .sub{font-size:16.5px;margin-top:auto;padding-bottom:2px}
.il-r{flex:1;display:flex;align-items:center;justify-content:center;min-width:0}
.fig{position:relative;display:flex;flex-direction:column;align-items:center}
.win{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px var(--frame-line),var(--shadow)}
.win .bar{height:26px;background:var(--bar);display:flex;align-items:center;gap:6px;padding:0 10px}
.win .bar i{width:9px;height:9px;border-radius:50%;background:var(--bar-dot);display:block;flex:none}
.win .bar .url{margin-left:12px;background:var(--url);border-radius:5px;height:17px;display:flex;align-items:center;padding:0 10px;font-size:10.5px;color:var(--mute);width:300px}
.ill{font-size:11.5px;font-weight:600;color:${PLATE_INK};background:#FFD86B;border-radius:4px;padding:2px 7px;white-space:nowrap}
.win .bar .ill{margin-left:auto}
.phones{position:relative}
.phones .ill{position:absolute;right:0;top:0}
.seam{position:absolute;top:-6px;width:2px;background:var(--accent);left:calc(50% - 1px);box-shadow:0 0 0 1px var(--bg)}
.sides{display:flex;width:100%;margin-top:12px}
.sides>div{flex:1;display:flex;align-items:center;gap:9px;color:var(--ink);font-size:15px;white-space:nowrap}
.sides>div:first-child{justify-content:flex-end;padding-right:16px}
.sides>div:last-child{padding-left:16px}
.sides .slot{gap:8px}
.sides .plate{border:0;border-radius:8px}
.sides .tn{font-size:15px;font-weight:620;color:var(--ink)}
.sides span.r{color:var(--mute);font-weight:400}
.cv>.foot{margin-top:14px}
`;

/** An illustrated poster (see ILLUSTRATED). Totals only: the number of verified migrations, nothing about the drawing. */
export function illustratedPoster(id, f, size = { w: 1280, h: 640 }) {
  const c = ILLUSTRATED.find((x) => x.id === id);
  if (!c) throw new Error(`no illustrated poster "${id}"`);
  if (!f.packs[c.pack]?.verdict) throw new Error(`illustrated poster ${id}: its pair ${c.pack} is not verified in the proof ledger`);
  const n = Object.values(f.packs).filter((p) => p.verdict).length;
  const phone = c.screen === 'mobile';
  const s = screen(c.screen, phone ? 600 : 636);
  const frame = phone
    ? `<div class="phones">${s.html}<span class="ill" data-box="illustration">Illustration</span></div>`
    : `<div class="win"><div class="bar"><i></i><i></i><i></i><span class="url">${esc(c.host)}</span><span class="ill" data-box="illustration">Illustration</span></div>${s.html}</div>`;
  const frameH = s.h + (phone ? 0 : 26);
  const side = (tech, label, role) => `${slot(tech, 28, label)}<span class="r">${role}</span>`;
  const body = `<style>${illCss}</style>
<div class="il">
<div class="il-l">${lockup()}<p class="kind" data-box="kind">${esc(c.kind)}</p><h1 data-box="head">${esc(c.head)}</h1>
<p class="v" data-box="verdict">${n} verified migrations<small>Every result comes from an attested run in the public proof ledger.</small></p>
<p class="sub" data-box="sub">${esc(c.sub)}</p></div>
<div class="il-r"><div class="fig" data-box="figure">${frame}<div class="seam" style="height:${frameH + 50}px"></div>
<div class="sides"><div data-box="side-old">${side(c.from, c.fromLabel, 'original')}</div><div data-box="side-new">${side(c.to, c.toLabel, 'rewrite')}</div></div>
</div></div></div>${foot(esc(ILLUSTRATION_NOTE))}`;
  return { html: page(body, { ...size }), claims: [], text: [c.head, c.sub] };
}

// ---------------------------------------------------------------- overview hero: big, grouped, logos only
/** Groups of the overview hero: only stacks that have a pack in this repository; `soon` marks a group with no verified pack. */
export const OVERVIEW_GROUPS = [
  { kind: 'Web', from: ['vue', 'angular', 'react'], to: ['react', 'nextjs'] },
  { kind: 'Backend', from: ['express', 'spring-boot', 'django', 'flask', 'laravel', 'rails'], to: ['fastify', 'hono', 'nestjs', 'fastapi', 'go', 'rust'] },
  { kind: 'Mobile', from: ['expo', 'flutter'], to: ['swiftui', 'jetpack-compose', 'flutter', 'expo'] },
  { kind: 'CMS, full-stack', from: ['wordpress', 'symfony', 'nextjs'], to: ['nextjs', 'laravel'] },
];

export function overviewHero(f, size = { w: 1280, h: 640 }) {
  const n = Object.values(f.packs).filter((p) => p.verdict).length;
  const LH = 52;
  const plate = 62;
  // logos speak for themselves; a technology shown as text (Apple marks) keeps its name under our icon
  const tile = (id) => {
    const t = techSlot(id, { size: plate, cap: markInk(LH) });
    return `<div class="tile${isLogo(id) ? ' logo' : ''}" title="${esc(nameOf(id))}">${t}</div>`;
  };
  const more = `<div class="tile more" data-box="more"><span class="plus">+</span><span class="mt">more</span></div>`;
  const most = Math.max(...OVERVIEW_GROUPS.map((g) => g.from.length));
  const rows = OVERVIEW_GROUPS.map(
    (g) => `<div class="grow" data-box="group-${g.kind}"><div class="gk">${esc(g.kind)}${g.soon ? '<span class="soon">in progress</span>' : ''}</div><div class="gl from">${g.from.map(tile).join('')}</div>${arrow2(TH.ink, 40)}<div class="gl">${g.to.map(tile).join('')}${more}</div></div>`,
  ).join('');
  const body = `<style>
.ovh h1{font-size:64px;letter-spacing:-.035em;margin-top:16px}
.ovh .proof{font-size:23px;color:var(--mute);margin-top:4px;letter-spacing:-.01em}
.ovh .next{font-size:17px;color:var(--ink);margin-top:4px}
.ovh .next b{font-weight:600}
.tile.more{border:2px dashed var(--mute);border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--ink);box-sizing:border-box}
.tile.more .plus{font-size:28px;line-height:24px;font-weight:400}
.tile.more .mt{font-size:12px;font-weight:600;margin-top:2px}
.groups{margin-top:16px;display:flex;flex-direction:column;gap:10px}
.grow{display:flex;align-items:center;gap:14px}
.gk{width:132px;flex:none;color:var(--ink);font-size:18px;font-weight:600;line-height:1.15}
.soon{display:block;font-size:12.5px;font-weight:500;color:var(--mute);margin-top:2px}
.gl{display:flex;gap:8px}
.gl.from{width:${most * 70}px;flex:none;justify-content:flex-end}
.tile{width:62px;height:62px;position:relative}
.tile .plate{border:0;border-radius:14px}
.tile.logo .tn{display:none}
.tile:not(.logo) .tn{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:10.5px;font-weight:600;color:${PLATE_INK}}
.tile:not(.logo) .plate svg{margin-top:-10px}
</style><div class="mid ovh" style="justify-content:flex-start">
${lockup(LH)}
<h1 data-box="head">Rewrite any application.</h1>
<p class="proof" data-box="proof">${n} verified migrations. Every one proved.</p>
<p class="next" data-box="next">More migrations on the way. Pick one to build: <b>farisbasha.github.io/rewrite-anything/migrations/wanted</b></p>
<div class="groups" data-box="groups">${rows}</div>
</div>${foot('Stacks with a pack in this repository. Some pairs are one-way today. Count from the proof ledger.')}`;
  return { html: page(body, { ...size }), claims: [], text: ['Rewrite any application.'] };
}

// ---------------------------------------------------------------- proof posters: a real application we proved
// A proof poster shows a real application's screen from one proof run, split down the middle: the left half is the
// original's capture and the right half the port's capture of the same state (both committed, listed in captures.json
// with the application's licence). Every number on it is that ledger entry's, read from posters/proof-entries.json (the
// snapshot `node build.mjs facts` writes from the ledger, src/proof-entry.mjs); the build and scripts/check-proofs.mjs
// compare the snapshot with the ledger. It is not an illustration and never says so.

/** The proof posters: captures.json entries of kind "proof". */
export const PROOFS = () =>
  Object.entries(CAPTURES())
    .filter(([, c]) => c && typeof c === 'object' && c.kind === 'proof')
    .map(([id, c]) => ({ id, ...c }));
export const PROOF_ENTRIES = () => readJson(new URL('../posters/proof-entries.json', import.meta.url)).entries;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** "galaxy-a22-5g" -> "phone", "desktop-1280" -> "desktop"; phone first. */
const viewportWords = (vs) => {
  const w = [...new Set(vs.map((v) => (/^desktop/.test(v) ? 'desktop' : /^tablet/.test(v) ? 'tablet' : 'phone')))];
  const order = ['phone', 'tablet', 'desktop'];
  return w.sort((a, b) => order.indexOf(a) - order.indexOf(b));
};

/** What a proof poster prints from its ledger entry, in words. Exported for the checks. */
export function proofNumbers(e) {
  const vw = viewportWords(e.viewports);
  const budget = e.pixelBudgetSource === 'noise-floor' ? e.pixelBudgetPx : e.noiseFloorPx;
  return {
    verdict: `${fmt(e.pass)} of ${fmt(e.total)} states match.`,
    stats: [
      [`${e.states} × ${e.viewports.length}`, `states × ${vw.join(' and ')}`],
      [`${e.structurePct}%`, 'structure the same'],
      [`${fmt(e.diffPxMax)} px`, `different, against a ${fmt(budget)} px noise floor`],
      [e.consoleClean ? 'clean' : 'errors', 'console, every state'],
    ],
    run: `Ledger run ${e.run.id}, ${e.provenance === 'attested' ? 'attested, ' : ''}${day(e.run.date)}.`,
  };
}

const proofCss = `
.pf{display:flex;gap:36px;flex:1;min-height:0}
.pf-l{width:404px;flex:none;display:flex;flex-direction:column}
.pf-l .kind{margin-top:26px;color:var(--accent-text);font-size:17px;font-weight:600}
.pf-l h1{font-size:38px;margin-top:8px}
.pf-l h1 .vd{display:block;color:var(--accent-text);margin-top:4px}
.pst{display:grid;grid-template-columns:1fr 1fr;gap:14px 22px;margin-top:20px}
.pst div{border-top:2px solid var(--accent);padding-top:8px}
.pst b{display:block;font-size:25px;font-weight:620;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--ink)}
.pst span{display:block;font-size:14px;line-height:1.3;color:var(--mute);margin-top:3px}
.pf-l .sub{font-size:15.5px;margin-top:auto;padding-bottom:2px}
.pf-r{flex:1;display:flex;align-items:center;justify-content:center;min-width:0}
.fig{position:relative;display:flex;flex-direction:column;align-items:center}
.win{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px var(--frame-line),var(--shadow)}
.win .bar{height:26px;background:var(--bar);display:flex;align-items:center;gap:6px;padding:0 10px}
.win .bar i{width:9px;height:9px;border-radius:50%;background:var(--bar-dot);display:block;flex:none}
.win .bar .url{margin-left:12px;background:var(--url);border-radius:5px;height:17px;display:flex;align-items:center;padding:0 10px;font-size:10.5px;color:var(--mute);width:300px;white-space:nowrap}
.win .bar .real{margin-left:auto;font-size:11.5px;font-weight:600;color:#fff;background:var(--accent);border-radius:4px;padding:2px 7px;white-space:nowrap}
.shot{position:relative;overflow:hidden}
.shot img{position:absolute;left:0;top:0;display:block}
.shot img.port{clip-path:inset(0 0 0 50%)}
.seam{position:absolute;top:-6px;width:2px;background:var(--accent);left:calc(50% - 1px);box-shadow:0 0 0 1px var(--bg)}
.sides{display:flex;width:100%;margin-top:12px}
.sides>div{flex:1;display:flex;align-items:center;gap:9px;color:var(--ink);font-size:15px;white-space:nowrap}
.sides>div:first-child{justify-content:flex-end;padding-right:16px}
.sides>div:last-child{padding-left:16px}
.sides .slot{gap:8px}
.sides .plate{border:0;border-radius:8px}
.sides .tn{font-size:15px;font-weight:620;color:var(--ink)}
.sides span.r{color:var(--mute);font-weight:400}
.cv>.foot{margin-top:14px}
`;

/** A proof poster (see PROOFS): the light theme shows `light`'s capture, the dark theme `dark`'s. */
export function proofPoster(id, f, size = { w: 1280, h: 640 }, entries = PROOF_ENTRIES()) {
  const c = PROOFS().find((x) => x.id === id);
  if (!c) throw new Error(`no proof poster "${id}"`);
  const shot = c[THEME] ?? c.light;
  const e = entries[c.ledgerEntry];
  const p = f.packs[c.pack];
  // a verdict only while the pack is verified and this entry passed every state
  const claim = !!(p?.verdict && e && e.pack === c.pack && e.result === 'pass' && e.verdict === 'pass' && e.pass === e.total);
  const n = e ? proofNumbers(e) : null;
  const W = 690;
  const H = Math.round((W * c.crop) / c.width);
  const fullH = Math.round((W * c.height) / c.width);
  const side = (tech, label, role) => `${slot(tech, 28, label)}<span class="r">${role}</span>`;
  const head = claim ? `${c.application}, moved to ${p.to}. ${n.verdict}` : `${c.application}, moved to ${p?.to ?? c.pack}.`;
  const stats = claim ? `<div class="pst" data-box="stats">${n.stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : '';
  const sub = claim ? `${n.run} ${p.from} original on the left, ${p.to} port on the right.` : 'Not verified in the proof ledger, so no result is shown.';
  const body = `<style>${proofCss}</style>
<div class="pf">
<div class="pf-l">${lockup()}<p class="kind" data-box="kind">Proved on a real application</p><h1 data-box="head">${claim ? `${esc(`${c.application}, moved to ${p.to}.`)}<span class="vd">${esc(n.verdict)}</span>` : esc(head)}</h1>
${stats}
<p class="sub" data-box="sub">${esc(sub)}</p></div>
<div class="pf-r"><div class="fig" data-box="figure"><div class="win"><div class="bar"><i></i><i></i><i></i><span class="url">${esc(shot.label)}</span><span class="real" data-box="real">Real capture</span></div>
<div class="shot" style="width:${W}px;height:${H}px"><img src="${capUrl(shot.original)}" width="${W}" height="${fullH}" alt=""><img class="port" src="${capUrl(shot.port)}" width="${W}" height="${fullH}" alt=""></div></div>
<div class="seam" style="height:${H + 26 + 50}px"></div>
<div class="sides"><div data-box="side-old">${side(p?.fromTech ?? 'meta', p?.from, 'original')}</div><div data-box="side-new">${side(p?.toTech ?? 'meta', p?.to, 'port')}</div></div>
</div></div></div>${foot(esc(c.credit))}`;
  return { html: page(body, { ...size }), claims: [{ pack: c.pack, claim }], text: [head, sub], numbers: claim ? n : null, entry: e ?? null };
}
