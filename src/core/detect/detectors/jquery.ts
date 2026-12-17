import { ev } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';
import { jsDep } from './js-common.js';

// A script tag that loads jQuery: jquery.js, jquery.min.js, jquery-3.4.1.min.js, or a CDN path such as /jquery/3.2.1/jquery.min.js.
const SCRIPT = /<script[^>]+src=["'][^"']*jquery(?:[-.]\d[\w.]*)?(?:\.min|\.slim(?:\.min)?)?\.js["']/i;

/**
 * jQuery pages and single-page applications: `jquery` in package.json or bower.json, or an HTML page at the folder's root that
 * loads jQuery with a script tag (many jQuery applications have no manifest at all). A fallback: any framework detector of the
 * folder (React, Vue, Angular, AngularJS, a server framework) wins, since many of those applications load jQuery too.
 */
export const jquery: Detector = {
  id: 'jquery',
  title: 'jQuery',
  language: 'JavaScript',
  frameworkId: 'jquery',
  kind: 'web-app',
  fallback: true,
  supersedes: ['node'],
  manifests: ['package.json', 'bower.json', 'index.html', '*.html'],
  detect(v) {
    const pages = v
      .list('.')
      .filter((e) => !e.dir && /\.html?$/i.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
    const loading = pages.filter((f) => SCRIPT.test(v.text(f) ?? ''));
    const npm = jsDep(v, 'jquery') ? (v.pkg()?.deps.jquery as string) : undefined;
    const bowerDeps = v.json('bower.json')?.dependencies as Record<string, string> | undefined;
    const bower = typeof bowerDeps?.jquery === 'string' ? bowerDeps.jquery : undefined;
    if (!npm && !bower && !loading.length) return undefined;
    const evidence = [
      ...(npm ? [ev('package.json', 'dependency jquery')] : []),
      ...(bower ? [ev('bower.json', 'bower dependency jquery')] : []),
      ...loading.slice(0, 3).map((f) => ev(f, 'loads jQuery with a script tag')),
    ];
    return {
      language: 'JavaScript',
      version: npm || bower ? cleanVersion((npm ?? bower) as string) : undefined,
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: pages.filter((f) => f === 'index.html' || loading.includes(f)).slice(0, 5),
      routes: { source: 'files', files: pages.slice(0, 20) },
      features: bower ? ['bower'] : [],
      confidence: npm || bower ? 0.8 : 0.75,
      evidence,
      // with a manifest, the pages usually live in a static folder of the same application: not a second stack
      owns:
        npm || bower
          ? ['public', 'static', 'www', 'app', 'src', 'dist'].filter((d) => v.exists(d))
          : undefined,
    };
  },
};
