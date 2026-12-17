import { ev, filesMatching } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';
import { found, jsDep, jsMatch } from './js-common.js';

const ROUTER = /\$stateProvider|\$routeProvider|\$urlRouterProvider/;
const ENTRIES = ['src/js/app.js', 'src/app.js', 'app/app.js', 'app/scripts/app.js', 'js/app.js', 'app.js'];

/**
 * AngularJS 1.x (not Angular 2+): the `angular` package in package.json, or in bower.json, which many AngularJS
 * applications of its time used instead. `@angular/core` belongs to the Angular detector.
 */
export const angularjs: Detector = {
  id: 'angularjs',
  title: 'AngularJS',
  language: 'JavaScript',
  frameworkId: 'angularjs',
  kind: 'web-app',
  manifests: ['package.json', 'bower.json'],
  detect(v) {
    if (jsDep(v, '@angular/core')) return undefined;
    const routes = {
      source: 'files' as const,
      files: filesMatching(v, ['.js', '.ts'], ROUTER, 8),
    };
    const features = [
      ...(jsDep(v, 'angular-ui-router', '@uirouter/angularjs') ? ['ui-router'] : []),
      ...(jsDep(v, 'angular-route') ? ['ngroute'] : []),
    ];
    const npm = jsMatch(v, {
      deps: ['angular'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ENTRIES,
      routes,
      defaultPort: 3000,
      features,
      extra: found(v, 'gulp or grunt build of its time', 'gulpfile.js', 'Gruntfile.js'),
    });
    if (npm) return npm;
    // bower.json: { "dependencies": { "angular": "~1.5.0", "angular-route": ... } }
    const bower = v.json('bower.json');
    const deps = { ...(bower?.dependencies as Record<string, string> | undefined) };
    if (typeof deps.angular !== 'string') return undefined;
    const entry = ENTRIES.filter((f) => v.exists(f));
    return {
      language: 'JavaScript',
      version: cleanVersion(deps.angular),
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: entry,
      routes,
      features: [
        'bower',
        ...(deps['angular-ui-router'] ? ['ui-router'] : []),
        ...(deps['angular-route'] ? ['ngroute'] : []),
      ],
      confidence: entry.length ? 0.9 : 0.85,
      evidence: [ev('bower.json', 'bower dependency angular')],
    };
  },
};
