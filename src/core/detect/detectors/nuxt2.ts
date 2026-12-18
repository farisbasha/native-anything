import type { Detector } from '../types.js';
import { found, jsDep, jsMatch } from './js-common.js';

/**
 * Nuxt 2 (end of life on 30 June 2024): the `nuxt` package in package.json at major version 2 (also `nuxt-edge` and
 * `@nuxt/core` of the 2.x line). It supersedes the `nuxt` detector and the Vue ones, so a Nuxt 2 application is offered the
 * packs that start from Nuxt 2 (`nuxt2-to-nuxt3`) before any other. Nuxt 3 and later stay with the `nuxt` detector.
 */
export const nuxt2: Detector = {
  id: 'nuxt2',
  title: 'Nuxt 2',
  language: 'JavaScript',
  frameworkId: 'nuxt2',
  kind: 'web-app',
  supersedes: ['nuxt', 'vue', 'vue2'],
  manifests: ['package.json'],
  detect(v) {
    const m = jsMatch(v, {
      deps: ['nuxt', 'nuxt-edge', 'nuxt-start'],
      kind: 'web-app',
      platforms: ['web', 'server'],
      entrypoints: ['nuxt.config.js', 'nuxt.config.ts', 'layouts/default.vue'],
      routes: { source: v.isDir('pages') ? 'files' : 'none', files: v.isDir('pages') ? ['pages'] : [] },
      commands: { build: 'npx nuxt build', run: 'npx nuxt start' },
      defaultPort: 3000,
      features: [
        ...(v.isDir('store') || jsDep(v, 'vuex') ? ['vuex'] : []),
        ...(v.isDir('middleware') ? ['route-middleware'] : []),
        ...(/serverMiddleware/.test(v.text('nuxt.config.js') ?? v.text('nuxt.config.ts') ?? '')
          ? ['server-middleware']
          : []),
      ],
      extra: found(v, 'Nuxt config', 'nuxt.config.js', 'nuxt.config.ts'),
    });
    // Only major version 2: "^2.15.6", "~2.17.0", "2.18.1". Nuxt 3 and an unknown range stay with the `nuxt` detector.
    if (!m || !/^2(\.|$)/.test(m.version ?? '')) return undefined;
    return m;
  },
};
