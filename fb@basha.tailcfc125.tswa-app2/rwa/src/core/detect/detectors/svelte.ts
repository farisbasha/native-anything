import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const svelte: Detector = {
  id: 'svelte',
  title: 'Svelte',
  language: 'TypeScript',
  frameworkId: 'svelte',
  kind: 'web-app',
  manifests: ['package.json'],
  detect(v) {
    return jsMatch(v, {
      deps: ['svelte'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ['src/main.ts', 'src/main.js', 'src/App.svelte'],
      routes: { source: 'none', files: [] },
      portFiles: ['vite.config.ts', 'vite.config.js'],
      defaultPort: 5173,
      extra: found(v, 'Svelte root component', 'src/App.svelte'),
    });
  },
};
