import fs from 'node:fs';
import path from 'node:path';

import { checkPack } from '../packs/check.js';
import { loadPackPoster, loadReportFacts, loadSelftestFacts, type PackPoster } from './facts.js';
import { packPoster } from './packs.js';
import { apiPoster, hero, social, trustPoster } from './showcase.js';
import { THEMES, type ThemeName } from './svg.js';

export { loadPackPoster, loadReportFacts, loadSelftestFacts } from './facts.js';
export { packPoster } from './packs.js';
export { apiPoster, hero, social, trustPoster } from './showcase.js';
export { THEMES, type ThemeName } from './svg.js';

export interface PosterFile {
  /** Path relative to the repository root. */
  file: string;
  svg: string;
  /** Raster size, when a PNG should be rendered from it. */
  png?: { w: number; h: number };
}

/** Docs-site social cards (1200 x 630): one per section. */
export const OG_PAGES: { name: string; eyebrow: string; head: [string, string]; sub: string }[] = [
  {
    name: 'default',
    eyebrow: 'rewrite-anything',
    head: ['Rewrite it with any agent.', 'Prove it still works.'],
    sub: 'The open proof layer for app and backend rewrites. A script decides pass or fail, never the model.',
  },
  {
    name: 'getting-started',
    eyebrow: 'Getting started',
    head: ['Your first result', 'in five minutes.'],
    sub: 'npx rewrite-anything assess, then your first parity run.',
  },
  {
    name: 'concepts',
    eyebrow: 'Concepts',
    head: ['What a claim', 'is made of.'],
    sub: 'Boundary, corpus, noise floor, comparators and waivers.',
  },
  {
    name: 'app-mode',
    eyebrow: 'App mode',
    head: ['Screens that', 'match, proven.'],
    sub: 'iOS simulator, Android device, web in headless Chrome.',
  },
  {
    name: 'api-mode',
    eyebrow: 'API mode',
    head: ['Backends that', 'behave the same.'],
    sub: 'Replay one corpus on old and new: responses, database state, side effects, access.',
  },
  {
    name: 'trust',
    eyebrow: 'Trust',
    head: ['The judge is', 'tested too.'],
    sub: 'Planted defects, noise floor and a waiver audit, with the misses listed.',
  },
  {
    name: 'packs',
    eyebrow: 'Packs',
    head: ['Migrations anyone', 'can add.'],
    sub: 'One folder, one fixed shape, one proof report.',
  },
  {
    name: 'reference',
    eyebrow: 'Reference',
    head: ['Every command,', 'every field.'],
    sub: 'CLI help and the parity report schema, generated from the code.',
  },
  {
    name: 'agents',
    eyebrow: 'Agents',
    head: ['Any agent writes.', 'The script judges.'],
    sub: 'Skills, AGENTS.md and the loop your agent follows.',
  },
  {
    name: 'roadmap',
    eyebrow: 'Roadmap',
    head: ['What exists,', 'what does not.'],
    sub: 'Nothing is claimed until a report in this repository shows it.',
  },
];

const STREAKLY = 'examples/streakly-swiftui/parity/parity-report.v0.json';

/** Everything the repository publishes as art, generated from committed reports. */
export function buildAll(root: string): PosterFile[] {
  const out: PosterFile[] = [];
  const themes: ThemeName[] = ['dark', 'light'];
  const swiftui = loadPackPoster(root, 'expo-to-swiftui');
  const streakly =
    swiftui.facts?.kind === 'report' ? swiftui.facts : loadReportFacts(root, STREAKLY, swiftui.spec.labels);
  const assets = '.github/assets';
  for (const th of themes) {
    const t = THEMES[th];
    out.push({ file: `${assets}/hero-animated-${th}.svg`, svg: hero({ theme: t, facts: streakly }) });
    const packsDir = path.join(root, 'packs');
    for (const id of fs.existsSync(packsDir) ? fs.readdirSync(packsDir).sort() : []) {
      if (!fs.existsSync(path.join(packsDir, id, 'pack.yaml'))) continue;
      const p: PackPoster = loadPackPoster(root, id);
      out.push({
        file: `${assets}/posters/pack-${id}-${th}.svg`,
        svg: packPoster(p, { theme: t, status: checkPack(p.dir).effective }),
      });
    }
    const gin = (n: string): ReturnType<typeof loadReportFacts> =>
      loadReportFacts(root, `examples/api-realworld/results/${n}/parity-report.v0.json`);
    out.push({
      file: `${assets}/posters/api-identical-backends-${th}.svg`,
      svg: apiPoster(t, [
        { old: 'Gin', neu: 'Express', f: gin('gin-vs-express') },
        { old: 'Gin', neu: 'Flask', f: gin('gin-vs-flask') },
      ]),
    });
    out.push({
      file: `${assets}/posters/trust-card-${th}.svg`,
      svg: trustPoster(t, loadSelftestFacts(root)),
    });
  }
  for (const pg of OG_PAGES)
    out.push({
      file: `site/public/og/${pg.name}.svg`,
      svg: social({
        theme: THEMES.dark,
        w: 1200,
        h: 630,
        facts: streakly,
        eyebrow: pg.eyebrow,
        head: pg.head,
        sub: pg.sub,
        art: 'mark',
      }),
      png: { w: 1200, h: 630 },
    });
  // social preview and launch sizes: PNG sources (rendered by scripts/posters/render.mjs)
  const t = THEMES.dark;
  out.push({
    file: `${assets}/social-preview.svg`,
    svg: social({ theme: t, w: 1280, h: 640, facts: streakly }),
    png: { w: 1280, h: 640 },
  });
  const launch: [string, number, number][] = [
    ['hn-link-preview', 1200, 630],
    ['x-card', 1600, 900],
    ['linkedin', 1200, 627],
    ['reddit', 1200, 675],
    ['square', 1080, 1080],
  ];
  for (const [name, w, h] of launch)
    out.push({
      file: `launch/${name}.svg`,
      svg: social({ theme: t, w, h, facts: streakly, eyebrow: 'open source · pre-release' }),
      png: { w, h },
    });
  return out;
}
