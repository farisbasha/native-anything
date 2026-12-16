import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const sveltekit: Detector = {
  id: 'sveltekit',
  title: 'SvelteKit',
  language: 'TypeScript',
  frameworkId: 'sveltekit',
  kind: 'web-app',
  supersedes: ['svelte'],
  manifests: ['package.json'],
  detect(v) {
    return jsMatch(v, {
      deps: ['@sveltejs/kit'],
      kind: 'web-app',
      platforms: ['web', 'server'],
      entrypoints: ['src/routes/+page.svelte', 'src/routes/+layout.svelte', 'src/app.html'],
      routes: {
        source: v.isDir('src/routes') ? 'files' : 'none',
        files: v.isDir('src/routes') ? ['src/routes'] : [],
      },
      portFiles: ['vite.config.ts', 'vite.config.js'],
      defaultPort: 5173,
      extra: found(v, 'SvelteKit config', 'svelte.config.js', 'svelte.config.ts'),
    });
  },
};
