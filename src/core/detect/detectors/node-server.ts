import { filesMatching, jsServerEntry, routesFrom } from '../lib.js';
import type { DetectorMatch } from '../types.js';
import type { DirView } from '../view.js';
import { jsMatch } from './js-common.js';

/** Shared by the Node HTTP framework detectors (Express, Fastify, Hono, Koa). Internal. */
export function nodeServer(
  v: DirView,
  deps: string[],
  routeRe: RegExp,
  feature?: string,
): DetectorMatch | undefined {
  const entry = jsServerEntry(v);
  const routeFiles = filesMatching(v, ['.ts', '.js', '.mjs'], routeRe, 12, v.isDir('src') ? 'src' : '.');
  return jsMatch(v, {
    deps,
    kind: 'backend',
    platforms: ['server'],
    entrypoints: entry,
    routes: routesFrom(v, routeFiles),
    portFiles: entry,
    defaultPort: 3000,
    commands: entry.length ? { run: `node ${entry[0].replace(/\.ts$/, '.js')}` } : {},
    features: feature ? [feature] : [],
  });
}
