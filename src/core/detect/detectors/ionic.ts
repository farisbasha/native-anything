import { filesMatching } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

/**
 * Ionic Angular applications: `@ionic/angular` in package.json. A hybrid mobile application (Angular pages drawn in a
 * WebView, native features through Capacitor plugins), so it is also an Angular web app: the Angular detector still
 * reports the same folder as a web app, and this one adds the mobile side that mobile packs start from.
 */
export const ionic: Detector = {
  id: 'ionic',
  title: 'Ionic (Angular)',
  language: 'TypeScript',
  frameworkId: 'ionic',
  kind: 'mobile-app',
  manifests: ['package.json'],
  detect(v) {
    return jsMatch(v, {
      deps: ['@ionic/angular'],
      kind: 'mobile-app',
      platforms: ['android', 'ios'],
      entrypoints: ['src/main.ts', 'src/app/app.component.ts', 'src/app/app.ts'],
      routes: {
        source: 'files',
        files: filesMatching(v, ['.routes.ts', '-routing.module.ts'], /path\s*:/, 8, 'src'),
      },
      commands: { build: 'npm run build && npx cap sync', run: 'npx cap run android' },
      features: v.exists('capacitor.config.ts') || v.exists('capacitor.config.json') ? ['capacitor'] : [],
      extra: [
        ...found(v, 'Capacitor configuration', 'capacitor.config.ts', 'capacitor.config.json'),
        ...found(v, 'native Android project', 'android/build.gradle', 'android/app/build.gradle'),
        ...found(v, 'native iOS project', 'ios/App/App.xcodeproj/project.pbxproj'),
      ],
    });
  },
};
