import { filesMatching } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const angular: Detector = {
  id: 'angular',
  title: 'Angular',
  language: 'TypeScript',
  frameworkId: 'angular',
  kind: 'web-app',
  manifests: ['package.json', 'angular.json'],
  detect(v) {
    return jsMatch(v, {
      deps: ['@angular/core'],
      kind: 'web-app',
      platforms: ['web'],
      entrypoints: ['src/main.ts', 'src/app/app.component.ts', 'src/app/app.ts'],
      routes: {
        source: 'files',
        files: filesMatching(v, ['.routes.ts', '-routing.module.ts'], /path\s*:/, 8, 'src'),
      },
      commands: { build: 'npx ng build', run: 'npx ng serve' },
      portFiles: ['angular.json'],
      defaultPort: 4200,
      extra: found(v, 'Angular workspace', 'angular.json'),
    });
  },
};
