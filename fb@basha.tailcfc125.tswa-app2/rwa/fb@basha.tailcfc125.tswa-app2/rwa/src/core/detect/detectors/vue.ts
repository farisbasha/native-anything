import { existing } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsDep, jsMatch } from './js-common.js';

export const vue: Detector = {
  id: 'vue',
  title: 'Vue',
  language: 'TypeScript',
  frameworkId: 'vue',
  kind: 'web-app',
  manifests: ['package.json'],
  detect(v) {
    const vite = jsDep(v, 'vite');
    return jsMatch(v, {
      deps: ['vue', '@vue/cli-service'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ['src/main.ts', 'src/main.js', 'src/App.vue'],
      routes: {
        source: 'files',
        files: existing(v, ['src/router/index.ts', 'src/router/index.js', 'src/router.ts', 'src/router.js']),
      },
      portFiles: ['vite.config.ts', 'vite.config.js', 'vue.config.js'],
      defaultPort: vite ? 5173 : 8080,
      features: [...(vite ? ['vite'] : []), ...(jsDep(v, 'vue-router') ? ['vue-router'] : [])],
      extra: found(v, 'Vue entry', 'src/App.vue'),
    });
  },
};
