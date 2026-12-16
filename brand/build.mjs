// Brand build: logo kit, tech layer, posters. `node build.mjs` regenerates everything (needs Chrome for PNGs).
// `node build.mjs --check` needs no Chrome: it checks the logo files, the frames, every composed poster (margins, red,
// the "=", words, screenshots, one headline) and that the posters match the committed reports.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, out, rootOut, write, closeBrowser, svgToPng, readJson, textPath } from './src/lib.mjs';
import { buildKit, lockupH, lockupV, lockupAlt } from './src/kit.mjs';
import { LOGOTYPE, MARK_MODE, OTHER_LOGOTYPES, logotypeEquals, logotypeHyphen, logotypePlain, markAt, markDifferenceFile, markFile, markSmallFile, tileFile } from './src/logo.mjs';
import { writeTech, checkTech } from './src/tech.mjs';
import { loadData } from './src/data.mjs';
import { col, span } from './src/grid.mjs';
import { Scene, checkScene } from './src/model.mjs';
import { browser, browserGeometry, eq, laptop, messageCard, neq, phone, phoneGeometry, serverCard, tablet, terminalCard } from './src/frames.mjs';
import { POSTER_NAMES, SPECS, compose, composeOg, doc, heroBoard } from './src/posters.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const run = (n) => only.length === 0 || only.includes(n);
const d = loadData();

// Every committed file a poster reads. A changed input without rebuilt posters fails `npm run check`.
const SHOTS = [
  ...['today', 'habit', 'settings'].flatMap((s) => ['original', 'native'].map((k) => `examples/streakly-swiftui/trust/recorded/${s}/${k}.png`)),
  'examples/streakly-swiftui/trust/defects/settings-0001/native.png',
  'examples/streakly-swiftui/trust/defects/settings-0001/result.json',
  ...['original', 'native'].map((k) => `examples/streakly-compose/proof/img/today-${k}.png`),
  ...['original', 'port'].map((k) => `packs/vue-to-react/proof/img/article@desktop-1280-${k}.png`),
];
const INPUTS = [
  'examples/streakly-swiftui/proof/proof-report.v0.json',
  'examples/streakly-swiftui/proof/board.json',
  'examples/streakly-swiftui/trust/fixture.json',
  'examples/streakly-swiftui/MAPPING.md',
  'examples/streakly-compose/proof/proof-report.v0.json',
  'examples/streakly-compose/proof/board.json',
  'examples/api-realworld/results/gin-vs-express/proof-report.v0.json',
  'examples/nextjs-realworld-express/results/nextjs-vs-express/proof-report.v0.json',
  'examples/api-laravel-express/results/planted-bugs/findings.json',
  'examples/api-laravel-express/README.md',
  'packs/vue-to-react/proof/results/proof-report.v0.json',
  'docs/trust/selftest.json',
  'packs/react-web-to-expo/proof/README.md',
  'packs/react-web-to-expo/proof/habit-tracker/README.md',
  'packs/react-web-to-expo/proof/todomvc/README.md',
  'brand/posters/pack-status.json',
  'packs/expo-to-swiftui/pack.yaml',
  'packs/expo-to-compose/pack.yaml',
  'packs/react-web-to-expo/pack.yaml',
  'brand/tech/allowlist.json',
  'brand/posters/og-pages.json',
  ...SHOTS,
];
// A release bump rewrites toolVersion / tool.version in the committed reports; that alone changes nothing a poster shows.
const stripVersion = (t) => t.replace(/^\s*"toolVersion": "[^"]*",?\n/m, '');
const sha = (f) => {
  const b = fs.readFileSync(path.join(ROOT, f));
  return crypto.createHash('sha256').update(f.endsWith('.png') ? b : stripVersion(b.toString('utf8'))).digest('hex').slice(0, 16);
};
const manifest = () => ({ schema: 'rewrite-anything/poster-manifest@1', note: 'Posters are generated from these committed inputs. Run `npm run build` in brand/ after any of them changes.', inputs: Object.fromEntries(INPUTS.map((f) => [f, sha(f)])) });

// ---- poster list: every poster in a light and a dark version ----
const DIR = { hero: 'hero', 'pack-expo-to-swiftui': 'packs', 'pack-expo-to-compose': 'packs', 'pack-react-web-to-expo': 'packs', 'pack-vue-to-react': 'packs' };
const POSTERS = POSTER_NAMES.map((name) => ({ name, dir: DIR[name] ?? 'showcase' }));
const LAUNCH = [
  ['x-post-1600x900', 1600, 900],
  ['linkedin-1200x627', 1200, 627],
  ['producthunt-gallery-1270x760', 1270, 760],
  ['x-header-1500x500', 1500, 500],
  ['square-1080x1080', 1080, 1080],
];
const LAUNCH_SET = ['hero', 'how-it-works', 'caught-difference', 'backend-finding', 'backend-match', 'backend-email', 'pack-expo-to-compose', 'pack-vue-to-react'];
const OG = readJson(out('posters', 'og-pages.json'));

/** Every composition the build writes, with what its data says (for the checks). */
function compositions() {
  const list = [];
  for (const P of POSTERS)
    for (const t of ['light', 'dark']) {
      const c = compose(P.name, t, d);
      list.push({ file: `brand/posters/${P.dir}/${P.name}-${t}.png`, ...c, w: 1280, h: 640, scale: 2 });
    }
  for (const name of LAUNCH_SET)
    for (const [ln, w, h] of LAUNCH) {
      const c = compose(name, 'light', d, { w, h });
      list.push({ file: `launch/${name}-${ln}.png`, ...c, w, h, scale: 1 });
    }
  for (const t of ['light', 'dark']) list.push({ file: `brand/posters/social/social-preview-${t}.png`, ...compose('hero', t, d, { scale: 1 }), w: 1280, h: 640, scale: 1 });
  for (const o of OG) list.push({ file: `brand/posters/og/${o.file}.png`, ...composeOg(o), spec: { allPass: null }, w: 1200, h: 630, scale: 1 });
  return list;
}

/**
 * A pack poster may claim a verdict (a "match" figure, a band, the "=" sign) only when the pack is verified in the proof
 * ledger (brand/posters/pack-status.json, kept equal to the ledger by scripts/check-proofs.mjs). Any other pack poster
 * must say what it is (experimental) and carry no verdict wording.
 */
const VERDICT_WORDS = /\b(match(es)?|looks? the same|identical|same pages)\b/i;
function checkPackClaims(c, P) {
  if (!P.pack) return [];
  const verified = d.verified.includes(P.pack);
  const out = [];
  if (!verified && P.verdict) out.push(`${c.file}: claims a verdict but ${P.pack} is not verified in the proof ledger (brand/posters/pack-status.json)`);
  if (!verified && P.allPass === true) out.push(`${c.file}: draws "=" but ${P.pack} is not verified in the proof ledger`);
  if (!verified) {
    const words = [...(c.scene?.els ?? []).filter((e) => e.kind === 'text').map((e) => e.str), ...(P.headline ?? []), P.sub ?? ''].filter((t) => VERDICT_WORDS.test(t));
    for (const t of words) out.push(`${c.file}: "${t}" is a verdict claim on a pack that is not verified in the proof ledger`);
  }
  return out;
}

/** The poster rules of BRAND-SWISS.md section 6 (B5, B6), run on every composition. */
function checkPosters(list) {
  const inputs = new Set(INPUTS);
  const problems = [];
  for (const c of list) {
    const P = c.spec;
    const u = c.w / 1280;
    problems.push(...checkScene(c.scene, { allPass: P.allPass ?? null, difference: !!P.difference, inputs, renderScale: (c.w === 1280 && c.h === 640 ? c.scale : 1) * u }).map((p) => `${c.file}: ${p}`));
    // both phones of a pair carry the same bands (what the checker leaves out is covered on both sides, or on neither)
    problems.push(...checkPackClaims(c, P));
    const phones = c.scene.els.filter((e) => e.device?.startsWith('phone'));
    if (new Set(phones.map((e) => e.bandPx.join('/'))).size > 1) problems.push(`${c.file}: the phones of one pair have different status/home bands`);
    if (c.arrangement === 'banner') {
      const hs = c.scene.els.filter((e) => e.role === 'headline');
      if (hs.some((e) => e.size * u < 56)) problems.push(`${c.file}: banner headline is under 56 px`);
    }
  }
  return problems;
}

/** Frame geometry with fixed inputs (B4). */
function checkFrames() {
  const P = [];
  const r = phoneGeometry('round', 190, { iw: 1179, ih: 2556 });
  if (r.W !== 204 || r.H !== 426 || r.radius !== 33) P.push(`phoneRound(sw 190): W ${r.W} H ${r.H} radius ${r.radius}, expected 204 / 426 / 33`);
  const s = phoneGeometry('square', 182, { iw: 393, ih: 876 });
  if (s.W !== 194 || s.H !== 418) P.push(`phoneSquare(sw 182): W ${s.W} H ${s.H}, expected 194 / 418`);
  const b = browserGeometry(466);
  if (b.cw !== 462 || b.ch !== 289) P.push(`browser(w 466): content ${b.cw} x ${b.ch}, expected 462 x 289`);
  const src = fs.readFileSync(out('src', 'frames.mjs'), 'utf8');
  if (/<svg[\s>]/.test(src.replace(/`<svg[^`]*`/g, '')) || /simple-icons|\.svg['"]/.test(src)) P.push('frames.mjs embeds third-party SVG artwork');
  return P;
}

/** Logo rules (B1, B2). */
function checkLogo() {
  const P = [];
  const want = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#000" d="M4 12h36v12H4zM4 32h36v12H4zM44 36h16v16H44z"/></svg>';
  const wantTile = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#000"/><path fill="#fff" d="M8 12h28v12H8zM8 32h28v12H8zM40 36h16v16H40z"/></svg>';
  // the shipped mark is the source (tokens.json mark.source): the "=." geometry byte for byte, or the source file
  if (MARK_MODE === 'equals-stop' && (markFile() !== want || tileFile() !== wantTile)) P.push('the equals-stop mark differs from the geometry in BRAND-SWISS.md 1.3');
  if (fs.readFileSync(out('logo', 'mark.svg'), 'utf8') !== markFile()) P.push('brand/logo/mark.svg is not the mark source (run npm run build in brand/)');
  if (fs.readFileSync(out('logo', 'app-icon-square.svg'), 'utf8') !== tileFile()) P.push('brand/logo/app-icon-square.svg is not the tile of the mark source (run npm run build in brand/)');
  if (fs.readFileSync(out('logo', 'variants', 'equals-stop.svg'), 'utf8') !== want) P.push('brand/logo/variants/equals-stop.svg differs from BRAND-SWISS.md 1.3');
  const S = 100;
  const l = logotypeEquals({ x: 0, y: 0, size: S });
  if (Math.abs(l.width - 8.93 * S) > 0.01 * S) P.push(`logotype width ${l.width.toFixed(1)} at S 100, expected 893 (+-1)`);
  if (Math.abs(l.parts.stop.y + l.parts.stop.h) > 1e-6) P.push('the stop of the logotype does not sit on the baseline');
  const barCentre = -(l.parts.bars[0].y + (l.parts.bars[1].y + l.parts.bars[1].h)) / 2;
  if (Math.abs(barCentre - 0.264 * S) > 0.005 * S) P.push(`bar centre ${barCentre.toFixed(2)} above the baseline, expected 26.4`);
  if (!(logotypeHyphen({ size: S }).width > 0) || !(logotypePlain({ size: S }).width > 0)) P.push('a logotype is missing');
  for (const [f, s] of [
    ['lockup-horizontal-light.svg', lockupH({})],
    ['lockup-horizontal-dark.svg', lockupH({ dark: true })],
    ['lockup-stacked-light.svg', lockupV({})],
    ['wordmark-light.svg', lockupH({})],
    ...OTHER_LOGOTYPES.map((k) => [`variants/lockup-horizontal-${k}-light.svg`, lockupAlt(k)]),
  ])
    if (!fs.existsSync(out('logo', f)) || fs.readFileSync(out('logo', f), 'utf8') !== s) P.push(`brand/logo/${f} out of date (run npm run build in brand/)`);
  // never the mark beside the "=" logotype: it already contains it
  if (LOGOTYPE !== 'hyphen' && /<g transform/.test(lockupH({}))) P.push('the lockup puts the mark next to the logotype');
  // B1: grid and type measures
  if (col(7) !== 652 || span(6) !== 564 || span(5) !== 466) P.push(`grid: col(7) ${col(7)}, span(6) ${span(6)}, span(5) ${span(5)}`);
  const w1 = textPath('rewrite', { fontKey: 'archivo-900', size: 100, tracking: -0.03 }).width;
  const w2 = textPath('anything', { fontKey: 'archivo-900', size: 100, tracking: -0.03 }).width;
  if (Math.abs(w1 - 373.9) > 0.5 || Math.abs(w2 - 449.8) > 0.5) P.push(`Archivo 900 widths ${w1.toFixed(1)} / ${w2.toFixed(1)}, expected 373.9 / 449.8`);
  for (const f of fs.readdirSync(out('src'))) if (/bricolage/i.test(fs.readFileSync(out('src', f), 'utf8'))) P.push(`brand/src/${f} still mentions Bricolage`);
  const deps = Object.keys(readJson(out('package.json')).dependencies);
  for (const dep of deps.filter((x) => x.startsWith('@fontsource/'))) if (!['@fontsource/archivo', '@fontsource/jetbrains-mono'].includes(dep)) P.push(`unused font package ${dep}`);
  return P;
}

// ---- sheets: the logo sheet (B2 review) and the frame sheet (B4) ----
function logoSheet(theme) {
  const sc = new Scene(theme, { w: 1280, h: 720, name: 'logo-sheet' });
  const ink = sc.c('ink');
  const paper = sc.c('paper');
  const tile = (x, y, z) => `<g transform="translate(${x} ${y}) scale(${z / 64})">${tileFile({ bg: ink, fg: paper }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
  const lab = (t, x, y) => sc.text(t, { type: 'label', size: 15, x, y, fill: 'mute', role: 'label' }).svg;
  const body = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const at = (svg, x, y, z) => `<g transform="translate(${x} ${y}) scale(${z / 64})">${body(svg)}</g>`;
  const dk = theme === 'dark';
  let s = markAt(64, 64, 256, { ink }) + tile(368, 64, 256);
  // 16 to 96 px: the small cut up to 32 px, the full mark above
  let x = 64;
  for (const z of [96, 48, 32, 24, 16]) {
    s += `${at(z <= 48 ? markSmallFile(dk ? '#FFFFFF' : '#000000') : markFile(dk ? '#FFFFFF' : '#000000'), x, 360, z)}${tile(x + 304, 360, z)}`;
    x += z + 28;
  }
  s += lab(`mark (source: ${MARK_MODE === 'file' ? 'brand/logo/src/mark.svg' : 'the =. geometry'})`, 64, 348) + lab('tile', 368, 348) + lab('96 / 48 / 32 / 24 / 16 px (small cut up to 48)', 64, 480) + lab('96 / 48 / 32 / 24 / 16 px', 368, 480);
  s += at(markDifferenceFile(dk) ?? markFile(), 720, 64, 160) + at(markSmallFile(dk ? '#FFFFFF' : '#000000'), 920, 64, 160) + lab('difference state (one list row red), and the small cut', 720, 250);
  s += logotypePlain({ x: 64, y: 590, size: 64, ink }).svg + lab(`logotype "plain"${LOGOTYPE === 'plain' ? ' (chosen)' : ''}`, 64, 614);
  s += logotypeEquals({ x: 64, y: 680, size: 40, ink }).svg + lab(`"equals"${LOGOTYPE === 'equals' ? ' (chosen)' : ''}`, 480, 676);
  s += logotypeHyphen({ x: 640, y: 680, size: 40, ink }).svg + lab(`"hyphen"${LOGOTYPE === 'hyphen' ? ' (chosen)' : ''}`, 1110, 676);
  s += `<g transform="translate(990 380)">${logotypeStacked2(ink)}</g>`;
  return doc(1280, 720, `<rect width="1280" height="720" fill="${paper}"/>${s}`);
}
function logotypeStacked2(ink) {
  return `<g transform="scale(0.42)">${lockupV({ mono: ink }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
}
function frameSheet(theme) {
  const sc = new Scene(theme, { w: 1280, h: 720, name: 'frames' });
  sc.rect(0, 0, 1280, 720, { fill: 'paper', role: 'bg' });
  const ios = d.iosBands;
  phone(sc, 'round', 'examples/streakly-swiftui/trust/recorded/today/native.png', { x: 64, y: 80, sw: 160, bands: ios, flat: ios.flat });
  phone(sc, 'square', 'examples/streakly-compose/proof/img/today-native.png', { x: 264, y: 80, sw: 154, bands: { top: 28, bottom: 48 } });
  tablet(sc, null, { x: 460, y: 80, sw: 250, aspect: 1.33 });
  browser(sc, 'packs/vue-to-react/proof/img/home@desktop-1280-port.png', { x: 760, y: 80, w: 456, route: '/' });
  laptop(sc, 'packs/vue-to-react/proof/img/article@desktop-1280-port.png', { x: 800, y: 400, sw: 360 });
  serverCard(sc, { x: 64, y: 480, w: 300, name: 'Server (before)', request: 'GET /api/tags', code: 200, word: 'OK', size: 96 });
  messageCard(sc, { x: 400, y: 480, w: 330, name: 'Email (after)', rows: [['To', 'reader@test.com'], ['Subject', 'New article']], count: null, size: 96 });
  terminalCard(sc, { x: 400, y: 590, w: 330, lines: ['$ rwa prove today', 'PASS  looks the same'], size: 13 });
  eq(sc, 1000, 650, 48);
  neq(sc, 1100, 650, 48);
  sc.text('Frame kit: phone round, phone square, tablet, browser, laptop, server, message, terminal, "=" and the not-equal sign', { type: 'label', size: 15, x: 64, y: 40, fill: 'mute', role: 'label' });
  return doc(1280, 720, sc.body());
}

/** Remove generated files in a folder that this build no longer makes. */
function prune(dir, keep) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.png') && !keep.has(f)) fs.rmSync(path.join(dir, f));
}

async function main() {
  const man = manifest();
  if (check) {
    const problems = [...checkTech(), ...checkLogo(), ...checkFrames()];
    const cur = readJson(out('posters', 'manifest.json'));
    for (const f of INPUTS) if (cur.inputs[f] !== man.inputs[f]) problems.push(`posters are stale: ${f} changed since brand/posters/manifest.json (run npm run build in brand/)`);
    for (const f of Object.keys(cur.inputs)) if (!INPUTS.includes(f)) problems.push(`brand/posters/manifest.json lists ${f}, which the build no longer reads (run npm run build in brand/)`);
    for (const t of ['light', 'dark']) if (!fs.existsSync(out('posters', 'hero', `hero-board-${t}.svg`)) || fs.readFileSync(out('posters', 'hero', `hero-board-${t}.svg`), 'utf8') !== heroBoard(t, d).svg) problems.push(`hero-board-${t}.svg out of date`);
    const list = compositions();
    for (const c of list) if (!fs.existsSync(rootOut(c.file))) problems.push(`missing ${c.file}`);
    problems.push(...checkPosters(list));
    problems.push(...checkPosters([{ file: 'hero-board', ...heroBoard('light', d), spec: SPECS.hero(d), w: 1280, h: 640, scale: 1 }]));
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log(`brand check ok (${list.length} posters, logo, frames, ${INPUTS.length} inputs)`);
    return;
  }
  if (run('logo')) {
    console.log('logo kit:', (await buildKit()).length, 'files');
    for (const [f, t] of [['mark.svg', 'mark.svg'], ['mark-dark.svg', 'mark-dark.svg'], ['mark-animated-small.svg', 'mark-animated-small.svg'], ['mark-animated-small-dark.svg', 'mark-animated-small-dark.svg']]) fs.copyFileSync(out('logo', f), rootOut('site', 'src', 'assets', t));
    for (const f of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) fs.copyFileSync(out('logo', 'favicon', f), rootOut('site', 'public', f));
  }
  if (run('tech')) console.log('tech layer:', writeTech().length, 'files', checkTech());
  if (run('posters')) {
    const problems = checkPosters(compositions());
    if (problems.length) throw new Error(`poster rules fail:\n${problems.join('\n')}`);
    let n = 0;
    const keep = { hero: new Set(), showcase: new Set(), packs: new Set(), og: new Set(), launch: new Set(), social: new Set() };
    for (const t of ['light', 'dark']) write(out('posters', 'hero', `hero-board-${t}.svg`), heroBoard(t, d).svg);
    for (const c of compositions()) {
      await svgToPng(c.svg, rootOut(c.file), c.w, c.h, { scale: c.scale });
      const [dir, f] = c.file.split('/').slice(-2);
      (keep[dir] ?? keep.launch).add(f);
      n++;
    }
    const ogFiles = Object.fromEntries(OG.map((o) => [o.file, `brand/posters/og/${o.file}.png`]));
    write(out('posters', 'og', 'manifest.json'), `${JSON.stringify(ogFiles, null, 2)}\n`);
    for (const k of ['hero', 'showcase', 'packs', 'og', 'social']) prune(out('posters', k), keep[k]);
    prune(rootOut('launch'), keep.launch);
    for (const t of ['light', 'dark']) {
      await svgToPng(logoSheet(t), out('posters', 'sheets', `logo-sheet-${t}.png`), 1280, 720, { scale: 1 });
      await svgToPng(frameSheet(t), out('posters', 'sheets', `frames-${t}.png`), 1280, 720, { scale: 1 });
    }
    write(out('posters', 'manifest.json'), `${JSON.stringify(man, null, 2)}\n`);
    console.log('posters:', n, 'png');
    // README / repo-page copies, kept at the names the README already uses
    const A = rootOut('.github', 'assets');
    fs.copyFileSync(out('logo', 'lockup-horizontal-light.svg'), `${A}/lockup-light.svg`);
    fs.copyFileSync(out('logo', 'lockup-horizontal-dark.svg'), `${A}/lockup-dark.svg`);
    fs.copyFileSync(out('posters', 'hero', 'hero-light.png'), `${A}/hero-poster-light.png`);
    fs.copyFileSync(out('posters', 'hero', 'hero-dark.png'), `${A}/hero-poster-dark.png`);
    fs.copyFileSync(out('posters', 'hero', 'hero-board-light.svg'), `${A}/hero-board-light.svg`);
    fs.copyFileSync(out('posters', 'hero', 'hero-board-dark.svg'), `${A}/hero-board-dark.svg`);
    fs.copyFileSync(out('posters', 'social', 'social-preview-light.png'), `${A}/social-preview.png`);
    fs.copyFileSync(out('posters', 'social', 'social-preview-light.png'), `${A}/social-preview-brand.png`);
    for (const t of ['light', 'dark']) fs.copyFileSync(out('logo', 'variants', `lockup-horizontal-plain-${t}.svg`), `${A}/wordmark-${t}.svg`);
    fs.copyFileSync(out('logo', 'mark-animated.svg'), `${A}/mark-animated.svg`);
    fs.copyFileSync(out('logo', 'mark-animated-dark.svg'), `${A}/mark-animated-dark.svg`);
  }
}
await main();
await closeBrowser();
