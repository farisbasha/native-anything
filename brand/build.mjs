// Brand build: logo kit, tech layer, posters. `node build.mjs` regenerates everything (needs Chrome for PNGs).
// `node build.mjs --check` needs no Chrome: it verifies SVG outputs, the tech allow-list and that posters match the reports.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, out, rootOut, write, closeBrowser, svgToPng, readJson } from './src/lib.mjs';
import { buildKit, lockupH } from './src/kit.mjs';
import { writeTech, checkTech } from './src/tech.mjs';
import { loadData } from './src/data.mjs';
import { backendFinding, backendMatch, caught, doc, fit, hero, heroAnimated, howItWorks, ogCard, packCompose, packSwiftUI, packWeb, trustCard } from './src/posters.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const run = (n) => only.length === 0 || only.includes(n);
const d = loadData();

const SHOTS = [
  ...['today', 'habit', 'settings'].flatMap((s) => ['original', 'native'].map((k) => `examples/streakly-swiftui/parity/img/${s}-${k}.png`)),
  'examples/streakly-swiftui/trust/defects/settings-0001/native.png',
  'examples/streakly-swiftui/trust/defects/settings-0001/result.json',
  ...['original', 'native'].map((k) => `examples/streakly-compose/parity/img/today-${k}.png`),
];
const INPUTS = [
  'examples/streakly-swiftui/parity/parity-report.v0.json',
  'examples/streakly-swiftui/parity/board.json',
  'examples/streakly-swiftui/MAPPING.md',
  'examples/streakly-compose/parity/parity-report.v0.json',
  'examples/streakly-compose/parity/board.json',
  'examples/api-realworld/results/gin-vs-express/parity-report.v0.json',
  'examples/nextjs-realworld-express/results/nextjs-vs-express/parity-report.v0.json',
  'docs/trust/selftest.json',
  'packs/react-web-to-expo/proof/README.md',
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

// ---- poster list: every poster in a light (sun) and a dark (night) version ----
const POSTERS = [
  { name: 'hero', dir: 'hero', make: (t) => hero(t, d) },
  { name: 'how-it-works', dir: 'showcase', make: (t) => howItWorks(t, d) },
  { name: 'caught-difference', dir: 'showcase', make: (t) => caught(t, d) },
  { name: 'backend-finding', dir: 'showcase', make: (t) => backendFinding(t, d) },
  { name: 'backend-match', dir: 'showcase', make: (t) => backendMatch(t, d) },
  { name: 'trust-card', dir: 'showcase', make: (t) => trustCard(t, d) },
  { name: 'pack-expo-to-swiftui', dir: 'packs', make: (t) => packSwiftUI(t, d) },
  { name: 'pack-expo-to-compose', dir: 'packs', make: (t) => packCompose(t, d) },
  { name: 'pack-react-web-to-expo', dir: 'packs', make: (t) => packWeb(t, d) },
];
const LAUNCH = [
  ['x-post-1600x900', 1600, 900],
  ['linkedin-1200x627', 1200, 627],
  ['producthunt-gallery-1270x760', 1270, 760],
  ['x-header-1500x500', 1500, 500],
];
const LAUNCH_SET = ['hero', 'how-it-works', 'caught-difference', 'backend-finding', 'backend-match', 'pack-expo-to-compose'];
const OG = readJson(out('posters', 'og-pages.json'));

const heroBoard = (t) => {
  const a = heroAnimated(t, d);
  return doc(1280, 640, a.body, { css: a.css });
};
/** Remove generated files in a folder that this build no longer makes. */
function prune(dir, keep) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.png') && !keep.has(f)) fs.rmSync(path.join(dir, f));
}

async function main() {
  const man = manifest();
  if (check) {
    const problems = [...checkTech()];
    const cur = readJson(out('posters', 'manifest.json'));
    for (const f of INPUTS) if (cur.inputs[f] !== man.inputs[f]) problems.push(`posters are stale: ${f} changed since brand/posters/manifest.json (run npm run build in brand/)`);
    for (const f of Object.keys(cur.inputs)) if (!INPUTS.includes(f)) problems.push(`brand/posters/manifest.json lists ${f}, which the build no longer reads (run npm run build in brand/)`);
    for (const t of ['light', 'dark']) if (!fs.existsSync(out('posters', 'hero', `hero-board-${t}.svg`)) || fs.readFileSync(out('posters', 'hero', `hero-board-${t}.svg`), 'utf8') !== heroBoard(t)) problems.push(`hero-board-${t}.svg out of date`);
    for (const [t, s] of [['light', lockupH({})], ['dark', lockupH({ dark: true })]]) if (fs.readFileSync(out('logo', `lockup-horizontal-${t}.svg`), 'utf8') !== s) problems.push(`lockup-horizontal-${t}.svg out of date`);
    for (const P of POSTERS) for (const t of ['light', 'dark']) if (!fs.existsSync(out('posters', P.dir, `${P.name}-${t}.png`))) problems.push(`missing brand/posters/${P.dir}/${P.name}-${t}.png`);
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log('brand check ok');
    return;
  }
  if (run('logo')) console.log('logo kit:', (await buildKit()).length, 'files');
  if (run('tech')) console.log('tech layer:', writeTech().length, 'files', checkTech());
  if (run('posters')) {
    let n = 0;
    const keep = { hero: new Set(), showcase: new Set(), packs: new Set(), og: new Set(), launch: new Set() };
    for (const t of ['light', 'dark']) write(out('posters', 'hero', `hero-board-${t}.svg`), heroBoard(t));
    for (const P of POSTERS) {
      for (const t of ['light', 'dark']) {
        const f = `${P.name}-${t}.png`;
        await svgToPng(doc(1280, 640, P.make(t)), out('posters', P.dir, f), 1280, 640, { scale: 2 });
        keep[P.dir].add(f);
        n++;
      }
      if (LAUNCH_SET.includes(P.name)) {
        for (const [ln, w, h] of LAUNCH) {
          const f = `${P.name}-${ln}.png`;
          await svgToPng(doc(w, h, fit('light', P.make('light'), w, h)), rootOut('launch', f), w, h, { scale: 1 });
          keep.launch.add(f);
          n++;
        }
      }
    }
    // social preview (repo page) + docs-site social cards
    for (const t of ['light', 'dark']) {
      await svgToPng(doc(1280, 640, hero(t, d)), out('posters', 'social', `social-preview-${t}.png`), 1280, 640);
    }
    const ogFiles = {};
    for (const o of OG) {
      const f = `${o.file}.png`;
      await svgToPng(doc(1200, 630, fit('light', ogCard('light', d, o), 1200, 630)), out('posters', 'og', f), 1200, 630);
      keep.og.add(f);
      ogFiles[o.file] = `brand/posters/og/${f}`;
      n++;
    }
    write(out('posters', 'og', 'manifest.json'), `${JSON.stringify(ogFiles, null, 2)}\n`);
    for (const k of ['hero', 'showcase', 'packs', 'og']) prune(out('posters', k), keep[k]);
    prune(rootOut('launch'), keep.launch);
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
    fs.copyFileSync(out('logo', 'mark-animated.svg'), `${A}/mark-animated.svg`);
    fs.copyFileSync(out('logo', 'mark-animated-dark.svg'), `${A}/mark-animated-dark.svg`);
  }
}
await main();
await closeBrowser();
