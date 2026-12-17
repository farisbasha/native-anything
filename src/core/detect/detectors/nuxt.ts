import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const nuxt: Detector = {
  id: 'nuxt',
  title: 'Nuxt',
  language: 'TypeScript',
  frameworkId: 'nuxt',
  kind: 'web-app',
  supersedes: ['vue', 'vue2'],
  manifests: ['package.json'],
  detect(v) {
    const pages = ['pages', 'app/pages'].find((d) => v.isDir(d));
    return jsMatch(v, {
      deps: ['nuxt', 'nuxt3'],
      kind: 'web-app',
      platforms: ['web', 'server'],
      entrypoints: ['app.vue', 'app/app.vue', 'nuxt.config.ts', 'nuxt.config.js'],
      routes: { source: pages ? 'files' : 'none', files: pages ? [pages] : [] },
      commands: { build: 'npx nuxi build', run: 'node .output/server/index.mjs' },
      defaultPort: 3000,
      features: v.isDir('server/api') ? ['api-routes'] : [],
      extra: found(v, 'Nuxt config', 'nuxt.config.ts', 'nuxt.config.js'),
    });
  },
};
