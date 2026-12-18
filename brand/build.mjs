// Brand build (Wildcard). `node build.mjs` renders the logo kit, the technology layer and every poster from
// posters/facts.json (needs Chrome, no ledger). `node build.mjs facts` refreshes facts.json from the proof ledger (needs
// the repository built and `node dist/src/cli.js ledger pull`). `node build.mjs --check` needs neither Chrome nor the
// ledger: the kit equals its sources, the logos equal the allow-list, every poster exists and was built from the
// current inputs, and no poster claims a verdict for a pack the ledger does not count as verified.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assertNoLayoutProblems, closeBrowser, htmlToPng, out, readJson, ROOT, rootOut, write } from './src/lib.mjs';
import { buildKit, checkKit } from './src/kit.mjs';
import { checkTech, writeTech } from './src/tech.mjs';
import { buildFacts, FACTS_FILE, loadFacts, verifiedIds } from './src/facts.mjs';
import { verifiedBadge } from './src/badge.mjs';
import { CAPTURES, ILLUSTRATED, KINDS, PROOFS, checkSpec, generalPoster, heroMobile, illustratedPoster, kindPoster, THEME_NAMES, useTheme, ogCard, overviewHero, overviewPoster, packPoster, proofNumbers, proofPoster, socialPoster, visibleText } from './src/posters.mjs';
import { PROOF_ENTRIES_SCHEMA, deriveProofEntry, diffProofEntry, ledgerDir } from './src/proof-entry.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const run = (n) => (only.length === 0 ? n !== 'facts' && n !== 'proofs' : only.includes(n) || (n === 'proofs' && only.includes('facts')));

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
  'brand/posters/proof-entries.json',
  'brand/captures.json',
  ...Object.values(readJson(out('captures.json')))
    .filter((c) => typeof c === 'object')
    .flatMap((c) => [c.original, c.port, c.report, ...THEME_NAMES.flatMap((t) => [c[t]?.original, c[t]?.port])])
    .filter(Boolean),
];
const PROOF_FILE = out('posters', 'proof-entries.json');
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
  for (const c of PROOFS()) both(`brand/posters/proof/${c.id}.png`, (s) => proofPoster(c.id, f, s));
  both('brand/posters/overview.png', (s) => overviewHero(f, s));
  both('brand/posters/overview-all.png', (s) => overviewPoster(f, s));
  for (const k of KINDS) both(`brand/posters/kinds/${k.id}.png`, (s) => kindPoster(k, f, s));
  for (const id of verifiedIds(f)) both(`brand/posters/packs/pack-${id}.png`, (s) => packPoster(id, f, s));
  // docs-site social cards: light, like the site's default look in a link preview
  for (const o of readJson(out('posters', 'og-pages.json'))) add(`brand/posters/og/${o.file}.png`, (s) => ogCard(o, s), 1200, 630, 1);
  for (const id of Object.keys(f.packs).sort()) add(`brand/posters/og/packs/${id}.png`, (s) => packPoster(id, f, s), 1200, 630, 1);
  const launchSet = [['hero-mobile', (s) => heroMobile(f, s)], ...ILLUSTRATED.map((c) => [`hero-${c.file.split('/')[1]}`, (s) => illustratedPoster(c.id, f, s)]), ...PROOFS().map((c) => [`proof-${c.id}`, (s) => proofPoster(c.id, f, s)]), ['general', (s) => generalPoster(s)], ['overview', (s) => overviewHero(f, s)], ['overview-all', (s) => overviewPoster(f, s)], ...KINDS.map((k) => [k.id, (s) => kindPoster(k, f, s)])];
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

/** Write posters/proof-entries.json: the numbers of every ledger entry a proof poster shows, from the ledger. */
function writeProofEntries() {
  const dir = ledgerDir(ROOT);
  if (!dir) throw new Error('no proof ledger: run `node dist/src/cli.js ledger pull` in the repository root (or set RWA_LEDGER)');
  const entries = Object.fromEntries(PROOFS().map((c) => [c.ledgerEntry, deriveProofEntry(dir, c.ledgerEntry)]).sort(([a], [b]) => a.localeCompare(b)));
  write(PROOF_FILE, `${JSON.stringify({ schema: PROOF_ENTRIES_SCHEMA, note: 'Generated by `node build.mjs facts` (or `node build.mjs proofs`) in brand/ from the proof ledger entries the proof posters show (src/proof-entry.mjs). Do not edit by hand.', entries }, null, 2)}\n`);
  return entries;
}

/**
 * The proof posters: each shows its ledger entry's numbers and nothing else. Without a ledger the snapshot is checked
 * against the posters; with one (RWA_LEDGER or <root>/proofs) the snapshot is also checked against the ledger entry.
 */
function checkProofs(f) {
  const P = [];
  const snap = fs.existsSync(PROOF_FILE) ? readJson(PROOF_FILE) : null;
  if (!snap || snap.schema !== PROOF_ENTRIES_SCHEMA) return ['brand/posters/proof-entries.json is missing or not the current schema (run node build.mjs facts)'];
  const dir = ledgerDir(ROOT);
  const want = new Set(PROOFS().map((c) => c.ledgerEntry));
  for (const k of Object.keys(snap.entries)) if (!want.has(k)) P.push(`brand/posters/proof-entries.json: ${k} is not shown on any proof poster (run node build.mjs facts)`);
  for (const c of PROOFS()) {
    const name = `proof poster ${c.id}`;
    const e = snap.entries[c.ledgerEntry];
    if (!e) {
      P.push(`${name}: ledger entry ${c.ledgerEntry} is not in brand/posters/proof-entries.json (run node build.mjs facts)`);
      continue;
    }
    if (e.pack !== c.pack) P.push(`${name}: ledger entry ${c.ledgerEntry} is for ${e.pack}, not ${c.pack}`);
    // the credit names the original the ledger entry ran against
    const sha8 = e.original.sha?.slice(0, 8);
    if (!sha8 || !c.credit.includes(`pinned at ${sha8}`)) P.push(`${name}: the credit line does not name the original's commit ${sha8} from the ledger entry`);
    const repo = e.original.repo?.replace(/^https:\/\//, '');
    if (!repo || !c.credit.includes(repo)) P.push(`${name}: the credit line does not name the original's repository ${repo}`);
    for (const t of THEME_NAMES) {
      const shot = c[t];
      if (!shot) P.push(`${name}: no ${t} capture in captures.json`);
      else if (e.stateResults?.[shot.state] !== 'pass') P.push(`${name}: the ${t} capture is state ${shot.state}, which did not pass in ${c.ledgerEntry} (${e.stateResults?.[shot.state] ?? 'not in the run'})`);
    }
    for (const t of THEME_NAMES) {
      useTheme(t);
      const comp = proofPoster(c.id, f, { w: 1280, h: 640 }, snap.entries);
      const text = visibleText(comp.html);
      if (/illustration/i.test(text)) P.push(`${name} (${t}): a proof poster is a real capture and must not say "Illustration"`);
      if (!text.includes(c.credit)) P.push(`${name} (${t}): the credit line is missing or changed`);
      if (comp.claims[0].claim) {
        const n = proofNumbers(e);
        for (const s of [n.verdict, n.run, ...n.stats.flat()]) if (!text.includes(s)) P.push(`${name} (${t}): "${s}" from the ledger entry is not on the poster`);
        if (!text.includes(e.run.id)) P.push(`${name} (${t}): the run id ${e.run.id} is missing`);
      }
    }
    useTheme('light');
    if (dir) {
      let live;
      try {
        live = deriveProofEntry(dir, c.ledgerEntry);
      } catch (err) {
        P.push(`${name}: ${err.message}`);
        continue;
      }
      for (const d of diffProofEntry(e, live)) P.push(`${name}: brand/posters/proof-entries.json differs from the ledger entry ${c.ledgerEntry}: ${d} (run node build.mjs facts, then node build.mjs)`);
    }
  }
  if (!dir) console.warn('no proof ledger (rwa ledger pull): proof-entries.json checked against the posters only; scripts/check-proofs.mjs checks it against the ledger');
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
    const problems = [...checkKit(), ...checkTech(), ...checkPosters(f), ...checkProofs(f)];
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
  if (run('proofs')) console.log('proof entries:', Object.keys(writeProofEntries()).length);
  if (run('tech')) console.log('tech layer:', writeTech().length, 'logo files');
  if (run('logo')) console.log('logo kit:', (await buildKit()).length, 'files');
  if (run('posters')) {
    const f = loadFacts();
    const problems = [...checkPosters(f), ...checkProofs(f)];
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
