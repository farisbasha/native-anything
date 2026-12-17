import { existing } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsDep, jsMatch } from './js-common.js';

/**
 * Vue 2 (end of life on 31 December 2023): the `vue` package in package.json at major version 2. It supersedes the `vue`
 * detector, so a Vue 2 application is offered the packs that start from Vue 2 (`vue2-to-vue3`) before any other.
 */
export const vue2: Detector = {
  id: 'vue2',
  title: 'Vue 2',
  language: 'JavaScript',
  frameworkId: 'vue2',
  kind: 'web-app',
  manifests: ['package.json'],
  supersedes: ['vue'],
  detect(v) {
    const vite = jsDep(v, 'vite');
    const m = jsMatch(v, {
      deps: ['vue'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ['src/main.ts', 'src/main.js', 'src/App.vue'],
      routes: {
        source: 'files',
        files: existing(v, ['src/router/index.ts', 'src/router/index.js', 'src/router.ts', 'src/router.js']),
      },
      portFiles: ['vite.config.ts', 'vite.config.js', 'vue.config.js'],
      defaultPort: vite ? 5173 : 8080,
      features: [
        ...(vite ? ['vite'] : []),
        ...(jsDep(v, '@vue/cli-service') ? ['vue-cli'] : []),
        ...(jsDep(v, 'vue-router') ? ['vue-router'] : []),
        ...(jsDep(v, 'vuex') ? ['vuex'] : []),
      ],
      extra: found(v, 'Vue entry', 'src/App.vue'),
    });
    // Only major version 2: "^2.6.11", "~2.7.16", "2.6.14". Vue 3 and an unknown range stay with the `vue` detector.
    if (!m || !/^2(\.|$)/.test(m.version ?? '')) return undefined;
    return m;
  },
};
