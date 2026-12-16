import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const nextjs: Detector = {
  id: 'nextjs',
  title: 'Next.js',
  language: 'TypeScript',
  frameworkId: 'nextjs',
  kind: 'web-app',
  supersedes: ['react-web'],
  manifests: ['package.json'],
  detect(v) {
    const appDir = ['app', 'src/app'].find((d) => v.isDir(d));
    const pagesDir = ['pages', 'src/pages'].find((d) => v.isDir(d));
    const api =
      (appDir && v.isDir(`${appDir}/api`)) || (pagesDir && v.isDir(`${pagesDir}/api`)) ? ['api-routes'] : [];
    const routers = [...(appDir ? ['app-router'] : []), ...(pagesDir ? ['pages-router'] : [])];
    return jsMatch(v, {
      deps: ['next'],
      kind: 'web-app',
      platforms: ['web', 'server'],
      entrypoints: [
        ...(appDir ? [`${appDir}/layout.tsx`, `${appDir}/layout.jsx`, `${appDir}/layout.js`] : []),
        ...(pagesDir
          ? [`${pagesDir}/_app.tsx`, `${pagesDir}/_app.js`, `${pagesDir}/index.tsx`, `${pagesDir}/index.js`]
          : []),
      ],
      routes: {
        source: 'rwa-routes',
        files: [appDir, pagesDir].filter((x): x is string => !!x),
        command: 'rwa routes .',
      },
      commands: { build: 'npx next build', run: 'npx next start' },
      defaultPort: 3000,
      features: [...routers, ...api],
      extra: found(v, 'Next.js config', 'next.config.ts', 'next.config.mjs', 'next.config.js'),
    });
  },
};
