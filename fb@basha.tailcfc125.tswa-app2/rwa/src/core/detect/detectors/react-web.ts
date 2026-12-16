import type { Detector } from '../types.js';
import { found, jsDep, jsMatch } from './js-common.js';

export const reactWeb: Detector = {
  id: 'react-web',
  title: 'React (web)',
  language: 'TypeScript',
  frameworkId: 'react-web',
  kind: 'web-app',
  manifests: ['package.json'],
  detect(v) {
    if (!jsDep(v, 'react-dom', 'react-scripts', 'vite', '@vitejs/plugin-react', '@vitejs/plugin-react-swc'))
      return undefined;
    const bundler = jsDep(v, 'vite')
      ? 'vite'
      : jsDep(v, 'react-scripts')
        ? 'create-react-app'
        : jsDep(v, 'webpack', 'parcel');
    const router = jsDep(v, 'react-router', 'react-router-dom', '@tanstack/react-router', 'wouter');
    return jsMatch(v, {
      deps: ['react'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: [
        'src/main.tsx',
        'src/main.jsx',
        'src/index.tsx',
        'src/index.jsx',
        'src/index.js',
        'index.html',
      ],
      routes: { source: 'rwa-routes', files: [], command: 'rwa routes .' },
      portFiles: ['vite.config.ts', 'vite.config.js'],
      defaultPort: bundler === 'vite' ? 5173 : 3000,
      features: [...(bundler ? [bundler] : []), ...(router ? [router] : [])],
      extra: found(v, 'bundler config', 'vite.config.ts', 'vite.config.js', 'vite.config.mjs'),
    });
  },
};
