import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

/** Gatsby sites: `gatsby` in package.json; pages come from `src/pages/` and from `createPages` in `gatsby-node`. */
export const gatsby: Detector = {
  id: 'gatsby',
  title: 'Gatsby',
  language: 'TypeScript',
  frameworkId: 'gatsby',
  kind: 'web-app',
  supersedes: ['react-web'],
  manifests: ['package.json'],
  detect(v) {
    const node = ['gatsby-node.ts', 'gatsby-node.js', 'gatsby-node.mjs'].filter((f) => v.exists(f));
    const pages = ['src/pages', 'src/templates'].filter((d) => v.isDir(d));
    return jsMatch(v, {
      deps: ['gatsby'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ['gatsby-config.ts', 'gatsby-config.js', 'gatsby-config.mjs'],
      routes: { source: pages.length || node.length ? 'files' : 'none', files: [...pages, ...node] },
      commands: { build: 'npx gatsby build', run: 'npx gatsby serve' },
      defaultPort: 9000,
      features: node.length ? ['create-pages'] : [],
      extra: found(
        v,
        'Gatsby browser or SSR API',
        'gatsby-browser.ts',
        'gatsby-browser.js',
        'gatsby-ssr.ts',
        'gatsby-ssr.js',
      ),
    });
  },
};
