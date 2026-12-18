import { ev, filesMatching } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';
import { jsDep } from './js-common.js';

// A script tag that loads Backbone: backbone.js, backbone-min.js, backbone.min.js, backbone-1.1.2.js, or a CDN path.
const SCRIPT = /<script[^>]+src=["'][^"']*backbone(?:[-.]\d[\w.]*)?(?:[-.]min)?\.js["']/i;
const ROUTER = /Backbone\.Router\.extend/;
// Folders where a Backbone application without a build keeps its page next to a small server (app/index.html).
const PAGE_DIRS = ['.', 'app', 'public', 'static', 'www'];

/**
 * Backbone.js applications: `backbone` in package.json or bower.json, or an HTML page (at the folder's root or in app/, public/,
 * static/, www/) that loads Backbone with a script tag; many of them have no manifest. Marionette on top is a feature. Backbone
 * applications load jQuery too: the jQuery detector is a fallback and loses to this one.
 */
export const backbone: Detector = {
  id: 'backbone',
  title: 'Backbone.js',
  language: 'JavaScript',
  frameworkId: 'backbone',
  kind: 'web-app',
  supersedes: ['node'],
  manifests: ['package.json', 'bower.json', 'index.html', '*.html', 'app/index.html', 'public/index.html'],
  detect(v) {
    const pages = PAGE_DIRS.flatMap((d) =>
      (v.list(d) ?? [])
        .filter((e) => !e.dir && /\.html?$/i.test(e.name))
        .map((e) => (d === '.' ? e.name : `${d}/${e.name}`)),
    );
    const loading = pages.filter((f) => SCRIPT.test(v.text(f) ?? ''));
    const npm = jsDep(v, 'backbone') ? (v.pkg()?.deps.backbone as string) : undefined;
    const bowerDeps = v.json('bower.json')?.dependencies as Record<string, string> | undefined;
    const bower = typeof bowerDeps?.backbone === 'string' ? bowerDeps.backbone : undefined;
    if (!npm && !bower && !loading.length) return undefined;
    const marionette =
      jsDep(v, 'backbone.marionette') ||
      typeof bowerDeps?.['backbone.marionette'] === 'string' ||
      typeof bowerDeps?.marionette === 'string';
    return {
      language: 'JavaScript',
      version: npm || bower ? cleanVersion((npm ?? bower) as string) : undefined,
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: loading.slice(0, 5),
      routes: { source: 'files', files: filesMatching(v, ['.js', '.ts', '.coffee'], ROUTER, 8) },
      features: [...(bower ? ['bower'] : []), ...(marionette ? ['marionette'] : [])],
      confidence: npm || bower ? 0.85 : 0.8,
      evidence: [
        ...(npm ? [ev('package.json', 'dependency backbone')] : []),
        ...(bower ? [ev('bower.json', 'bower dependency backbone')] : []),
        ...loading.slice(0, 3).map((f) => ev(f, 'loads Backbone with a script tag')),
      ],
      // the page folders belong to this application: not a second stack
      owns: PAGE_DIRS.filter((d) => d !== '.' && v.exists(d)),
    };
  },
};
