// Brand build (Wildcard). `node build.mjs` renders the logo kit, the technology layer and every poster from
// posters/facts.json (needs Chrome, no ledger). `node build.mjs facts` refreshes facts.json from the proof ledger (needs
// the repository built and `node dist/src/cli.js ledger pull`). `node build.mjs --check` needs neither Chrome nor the
// ledger: the kit equals its sources, the logos equal the allow-list, every poster exists and was built from the
// current inputs, and no poster claims a verdict for a pack the ledger does not count as verified.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assertNoLayoutProblems, closeBrowser, htmlToPng, out, readJson, rootOut, write } from './src/lib.mjs';
import { buildKit, checkKit } from './src/kit.mjs';
import { checkTech, writeTech } from './src/tech.mjs';
import { buildFacts, FACTS_FILE, loadFacts, verifiedIds } from './src/facts.mjs';
import { verifiedBadge } from './src/badge.mjs';
import { CAPTURES, ILLUSTRATED, KINDS, checkSpec, generalPoster, heroMobile, illustratedPoster, kindPoster, THEME_NAMES, useTheme, ogCard, overviewHero, overviewPoster, packPoster, socialPoster } from './src/posters.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const run = (n) => (only.length === 0 ? n !== 'facts' : only.includes(n));

// Every committed file a poster depends on. A changed input without rebuilt posters fails the check.
const INPUTS = [
  'brand/posters/facts.json',
  'brand/posters/og-pages.json',
  'brand/posters/pack-status.json',
  'brand/tech/allowlist.json',
  'brand/tokens.json',
  'brand/logo/src/mark.svg',
  'brand/logo/src/lockup.svg',
  'brand/fonts/InstrumentSans-Variable.woff2',
  'brand/fonts/DMMono-Regular.woff2',
  'brand/src/posters.mjs',
  'brand/src/tech.mjs',
  'brand/src/illustrations.mjs',
  'brand/captures.json',
  ...Object.values(readJson(out('captures.json')))
    .filter((c) => typeof c === 'object')
    .flatMap((c) => [c.original, c.port, c.report]),
];
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(rootOut(f))).digest('hex').slice(0, 16);
const manifest = () => ({ schema: 'rewrite-anything/poster-manifest@2', note: 'Posters are generated from these committed inputs. Run `node build.mjs` in brand/ after any of them changes.', inputs: Object.fromEntries(INPUTS.map((f) => [f, sha(f)])) });

const LAUNCH = [
  ['x-post-1600x900', 1600, 900],
  ['linkedin-1200x627', 1200, 627],
];

/** Every poster the build writes: { file, make(size) -> { html, claims }, w, h, scale }. */
function compositions(f) {
  const L = [];
  // one theme: a file shown where the reader's colour scheme is unknown (a feed, a link preview)
  const add = (file, make, w = 1280, h = 640, scale = 2, theme = 'light') =>
    L.push({ file, theme, w, h, scale, make: (s) => (useTheme(theme), make(s)) });
  // both themes from one source: the light poster at `file`, the dark one beside it as `<name>-dark.png`
  const both = (file, make, w, h, scale) => {
    for (const t of THEME_NAMES) add(t === 'light' ? file : file.replace(/\.png$/, `-${t}.png`), make, w, h, scale, t);
  };
  both('brand/posters/general.png', (s) => generalPoster(s));
  // the GitHub social preview and the lockup card: dark, it stands out in feeds
  add('brand/posters/social-preview.png', (s) => illustratedPoster('web', f, s), 1280, 640, 1, 'dark');
  add('brand/posters/social-lockup.png', (s) => socialPoster(s), 1280, 640, 1, 'dark');
  both('brand/posters/hero/mobile.png', (s) => heroMobile(f, s));
  for (const c of ILLUSTRATED) both(`brand/posters/${c.file}.png`, (s) => illustratedPoster(c.id, f, s));
  both('brand/posters/overview.png', (s) => overviewHero(f, s));
  both('brand/posters/overview-all.png', (s) => overviewPoster(f, s));
  for (const k of KINDS) both(`brand/posters/kinds/${k.id}.png`, (s) => kindPoster(k, f, s));
  for (const id of verifiedIds(f)) both(`brand/posters/packs/pack-${id}.png`, (s) => packPoster(id, f, s));
  // docs-site social cards: light, like the site's default look in a link preview
  for (const o of readJson(out('posters', 'og-pages.json'))) add(`brand/posters/og/${o.file}.png`, (s) => ogCard(o, s), 1200, 630, 1);
  for (const id of Object.keys(f.packs).sort()) add(`brand/posters/og/packs/${id}.png`, (s) => packPoster(id, f, s), 1200, 630, 1);
  const launchSet = [['hero-mobile', (s) => heroMobile(f, s)], ...ILLUSTRATED.map((c) => [`hero-${c.file.split('/')[1]}`, (s) => illustratedPoster(c.id, f, s)]), ['general', (s) => generalPoster(s)], ['overview', (s) => overviewHero(f, s)], ['overview-all', (s) => overviewPoster(f, s)], ...KINDS.map((k) => [k.id, (s) => kindPoster(k, f, s)])];
  for (const [name, make] of launchSet) for (const [ln, w, h] of LAUNCH) both(`launch/${name}-${ln}.png`, make, w, h, 1);
  return L;
}

/** The poster rules on every composition, and pack-status.json against the facts. */
function checkPosters(f) {
  const status = readJson(out('posters', 'pack-status.json')).verified;
  const P = [];
  const want = verifiedIds(f);
  if (JSON.stringify([...status].sort()) !== JSON.stringify(want)) P.push(`brand/posters/pack-status.json (${status.join(', ')}) differs from the verified packs in facts.json (${want.join(', ')}): run node build.mjs facts, then node build.mjs`);
  for (const c of compositions(f)) P.push(...checkSpec(c.file, c.make({ w: c.w, h: c.h }), status));
  // every verified pack is on the overview and on one kind poster (a newly verified pack must be placed by hand)
  const onOverview = new Set(overviewPoster(f).claims.filter((x) => x.claim).map((x) => x.pack));
  const onKinds = new Set(KINDS.flatMap((k) => kindPoster(k, f).claims.filter((x) => x.claim).map((x) => x.pack)));
  for (const id of want) {
    if (!onOverview.has(id)) P.push(`${id} is verified but not on the overview poster: add it to overviewPoster in src/posters.mjs`);
    if (!onKinds.has(id)) P.push(`${id} is verified but on no kind poster: add a row to KINDS in src/posters.mjs`);
  }
  return P;
}

/** Generated PNGs this build no longer makes. */
function strays(list) {
  const want = new Set(list.map((c) => c.file));
  const found = [];
  const walk = (rel) => {
    const abs = rootOut(rel);
    if (!fs.existsSync(abs)) return;
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.png') && !want.has(r)) found.push(r);
    }
  };
  walk('brand/posters');
  walk('launch');
  return found;
}

async function main() {
  if (check) {
    const f = loadFacts();
    const problems = [...checkKit(), ...checkTech(), ...checkPosters(f)];
    const badge = rootOut('docs', 'badges', 'verified-packs.svg');
    if (!fs.existsSync(badge) || fs.readFileSync(badge, 'utf8') !== verifiedBadge(verifiedIds(f).length)) problems.push('docs/badges/verified-packs.svg differs from the verified packs in facts.json (run node build.mjs facts)');
    const cur = readJson(out('posters', 'manifest.json'));
    const man = manifest();
    for (const i of INPUTS) if (cur.inputs?.[i] !== man.inputs[i]) problems.push(`posters are stale: ${i} changed since brand/posters/manifest.json (run node build.mjs in brand/)`);
    const list = compositions(f);
    for (const c of list) if (!fs.existsSync(rootOut(c.file))) problems.push(`missing ${c.file} (run node build.mjs in brand/)`);
    for (const s of strays(list)) problems.push(`${s} is not made by the build any more (run node build.mjs in brand/)`);
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log(`brand check ok (${list.length} posters, logo kit, ${INPUTS.length} inputs)`);
    return;
  }
  if (run('facts')) {
    const f = await buildFacts();
    write(out('posters', 'pack-status.json'), `${JSON.stringify({ schema: 'rewrite-anything/poster-pack-status@1', note: 'Packs the proof ledger counts as verified, for the packs that have a poster. A poster may claim a verdict only for these. Written by `node build.mjs facts`; scripts/check-proofs.mjs fails when this file and the ledger disagree.', verified: verifiedIds(f) }, null, 2)}\n`);
    write(rootOut('docs', 'badges', 'verified-packs.svg'), verifiedBadge(verifiedIds(f).length));
    console.log(`facts: ${Object.keys(f.packs).length} packs, ${verifiedIds(f).length} verified, ${f.ledgerEntries} ledger entries`);
  }
  if (run('tech')) console.log('tech layer:', writeTech().length, 'logo files');
  if (run('logo')) console.log('logo kit:', (await buildKit()).length, 'files');
  if (run('posters')) {
    const f = loadFacts();
    const problems = checkPosters(f);
    if (problems.length) throw new Error(`poster rules fail:\n${problems.join('\n')}`);
    const list = compositions(f);
    const layout = [];
    for (const c of list) {
      const r = await htmlToPng(c.make({ w: c.w, h: c.h }).html, rootOut(c.file), c.w, c.h, { scale: c.scale });
      for (const p of r.problems) layout.push(`${c.file}: ${p}`);
    }
    assertNoLayoutProblems(layout); // fail before the manifest says the posters are current
    for (const s of strays(list)) fs.rmSync(rootOut(s));
    write(out('posters', 'manifest.json'), `${JSON.stringify(manifest(), null, 2)}\n`);
    fs.copyFileSync(out('posters', 'social-preview.png'), rootOut('.github', 'assets', 'social-preview.png'));
    console.log('posters:', list.length, 'png');
  }
}
try {
  await main();
} finally {
  await closeBrowser();
}
export { FACTS_FILE, path };
