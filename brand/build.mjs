// Brand build: logo kit, tech layer, posters. `node build.mjs` regenerates everything (needs Chrome for PNGs).
// `node build.mjs --check` needs no Chrome: it verifies SVG outputs, the tech allow-list and that posters match the reports.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, out, rootOut, write, closeBrowser, svgToPng, readJson } from './src/lib.mjs';
import { buildKit, lockupH } from './src/kit.mjs';
import { writeTech, checkTech, allow } from './src/tech.mjs';
import { loadData } from './src/data.mjs';
import { heroSvg } from './src/posters-hero.mjs';
import { packCard, bothNatives, apiMatrix, trustCard, webToExpo, ogCard } from './src/posters.mjs';
import { doc, fit } from './src/scene.mjs';
import { heroInner } from './src/posters-hero.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const run = (n) => only.length === 0 || only.includes(n);
const d = loadData();

const INPUTS = ['examples/streakly-swiftui/parity/parity-report.v0.json', 'examples/streakly-swiftui/parity/board.json', 'examples/streakly-compose/parity/parity-report.v0.json', 'examples/streakly-compose/parity/board.json', 'examples/api-realworld/results/gin-vs-express/parity-report.v0.json', 'examples/api-realworld/results/gin-vs-flask/parity-report.v0.json', 'docs/trust/selftest.json', 'packs/react-web-to-expo/proof/README.md', 'packs/expo-to-swiftui/pack.yaml', 'packs/expo-to-compose/pack.yaml', 'packs/react-web-to-expo/pack.yaml'];
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 16);
const manifest = () => ({ schema: 'rewrite-anything/poster-manifest@1', note: 'Posters are generated from these committed inputs. Run `npm run build` in brand/ after any of them changes.', inputs: Object.fromEntries(INPUTS.map((f) => [f, sha(f)])) });

// ---- poster list (name, builder, themes, scale) ----
const POSTERS = [
  { name: 'hero', dir: 'hero', themes: ['dark', 'light'], scale: 2, make: (t) => heroInner(t, d, { animate: false }) },
  { name: 'pack-expo-to-swiftui', dir: 'packs', themes: ['dark'], scale: 2, make: (t) => packCard(t, d, 'expo-to-swiftui') },
  { name: 'pack-expo-to-compose', dir: 'packs', themes: ['dark'], scale: 2, make: (t) => packCard(t, d, 'expo-to-compose') },
  { name: 'pack-react-web-to-expo', dir: 'packs', themes: ['dark'], scale: 2, make: (t) => packCard(t, d, 'react-web-to-expo') },
  { name: 'showcase-both-natives', dir: 'showcase', themes: ['dark'], scale: 2, make: (t) => bothNatives(t, d) },
  { name: 'showcase-web-to-expo', dir: 'showcase', themes: ['dark'], scale: 2, make: (t) => webToExpo(t, d) },
  { name: 'showcase-api-matrix', dir: 'showcase', themes: ['dark'], scale: 2, make: (t) => apiMatrix(t, d) },
  { name: 'trust-card', dir: 'showcase', themes: ['dark', 'light'], scale: 2, make: (t) => trustCard(t, d) },
];
const LAUNCH = [
  ['x-post-1600x900', 1600, 900],
  ['linkedin-1200x627', 1200, 627],
  ['producthunt-gallery-1270x760', 1270, 760],
  ['x-header-1500x500', 1500, 500],
];
const LAUNCH_SET = ['hero', 'trust-card', 'showcase-api-matrix', 'showcase-both-natives', 'showcase-web-to-expo'];
const OG = [
  { slug: 'home', title: 'Rewrite with any agent.\nProve it matches.', sub: 'The open proof layer for AI rewrites.', stats: [{ big: `${d.ios.summary.pass}/${d.ios.summary.total}`, label: 'iOS screens PASS' }, { big: `${d.trust.planted.caught}/${d.trust.planted.trials}`, label: 'planted defects caught' }, { big: `${d.apiExpress.total}`, label: 'API requests replayed' }] },
  { slug: 'trust', title: 'Trust card.\nThe judge, tested.', sub: 'Planted defects, false alarms and misses, published.', stats: [{ big: `${d.trust.planted.catchRate}%`, label: 'planted defects caught' }, { big: `${d.trust.benign.falseAlarms}/${d.trust.benign.trials}`, label: 'benign probes flagged', col: 'red' }] },
  { slug: 'packs', title: 'Packs.\nOne migration each.', sub: 'Skill, mappings, checklists and proof, in one fixed shape.', stats: [{ big: `${d.packs.length}`, label: 'packs, all experimental' }] },
  { slug: 'api-mode', title: 'API mode.\nSame spec, same answers?', sub: 'Replay one corpus against OLD and NEW backends.', stats: [{ big: `${d.apiExpress.total}`, label: 'requests per pair' }, { big: `${d.apiExpress.pass}`, label: 'identical, Gin to Express', col: 'red' }] },
  { slug: 'android', title: 'Android.\nReact Native to Compose.', sub: 'Measured on a real device over adb. Alpha.', stats: [{ big: `${d.android.summary.pass}/${d.android.summary.total}`, label: 'screens PASS', col: 'red' }, { big: `${d.android.summary.close}`, label: 'close' }] },
  { slug: 'web-to-expo', title: 'Web to Expo.\nStructure, not pixels.', sub: 'Compare what a user sees: texts, controls, order, colours.', stats: [{ big: `${d.web.states.length}/${d.web.states.length}`, label: 'states PASS' }, { big: `${d.web.seeded.length}/${d.web.seeded.length}`, label: 'seeded defects caught' }] },
  { slug: 'getting-started', title: 'Getting started.\nOne command.', sub: 'npx rewrite-anything assess, then port and prove.', stats: [] },
  { slug: 'contributing', title: 'Contribute.\nAdd a pack, a driver.', sub: 'Every extension point has a template and a check.', stats: [] },
];

async function main() {
  const man = manifest();
  const heroAnim = { light: heroSvg('light', d, { animate: true }), dark: heroSvg('dark', d, { animate: true }) };
  if (check) {
    const problems = [...checkTech()];
    const cur = readJson(out('posters', 'manifest.json'));
    for (const f of INPUTS) if (cur.inputs[f] !== man.inputs[f]) problems.push(`posters are stale: ${f} changed since brand/posters/manifest.json (run npm run build in brand/)`);
    for (const t of ['light', 'dark']) if (!fs.existsSync(out('posters', 'hero', `hero-board-${t}.svg`)) || fs.readFileSync(out('posters', 'hero', `hero-board-${t}.svg`), 'utf8') !== heroAnim[t]) problems.push(`hero-board-${t}.svg out of date`);
    const lk = [['light', lockupH({})], ['dark', lockupH({ dark: true })]];
    for (const [t, s] of lk) if (fs.readFileSync(out('logo', `lockup-horizontal-${t}.svg`), 'utf8') !== s) problems.push(`lockup-horizontal-${t}.svg out of date`);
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
    for (const t of ['light', 'dark']) write(out('posters', 'hero', `hero-board-${t}.svg`), heroAnim[t]);
    for (const P of POSTERS) {
      for (const t of P.themes) {
        const svg = doc(1280, 640, P.make(t));
        await svgToPng(svg, out('posters', P.dir, `${P.name}-${t}.png`), 1280, 640, { scale: P.scale });
        n++;
        if (t === 'dark' && LAUNCH_SET.includes(P.name)) {
          for (const [ln, w, h] of LAUNCH) {
            await svgToPng(doc(w, h, fit('dark', P.make('dark'), w, h, { uid: 'l' })), rootOut('launch', 'brand', `${P.name}-${ln}.png`), w, h, { scale: 1 });
            n++;
          }
        }
      }
    }
    // social preview (repo page) + docs-site OG images
    await svgToPng(doc(1280, 640, heroInner('dark', d, { animate: false })), out('posters', 'social', 'social-preview-dark.png'), 1280, 640);
    await svgToPng(doc(1280, 640, heroInner('light', d, { animate: false })), out('posters', 'social', 'social-preview-light.png'), 1280, 640);
    const og = {};
    for (const o of OG) {
      const f = out('posters', 'og', `${o.slug}.png`);
      await svgToPng(doc(1200, 630, fit('dark', ogCard('dark', d, o), 1200, 630, { uid: 'o' })), f, 1200, 630);
      og[o.slug] = path.relative(ROOT, f);
      n++;
    }
    write(out('posters', 'og', 'manifest.json'), `${JSON.stringify(og, null, 2)}\n`);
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
    fs.copyFileSync(out('posters', 'social', 'social-preview-dark.png'), `${A}/social-preview-brand.png`);
    fs.copyFileSync(out('logo', 'mark-animated.svg'), `${A}/mark-animated.svg`);
    fs.copyFileSync(out('logo', 'mark-animated-dark.svg'), `${A}/mark-animated-dark.svg`);
  }
}
await main();
await closeBrowser();
