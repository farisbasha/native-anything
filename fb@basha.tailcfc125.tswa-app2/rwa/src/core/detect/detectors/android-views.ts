import type { Detector } from '../types.js';
import { androidMatch } from './android-common.js';

export const androidViews: Detector = {
  id: 'android-views',
  title: 'Android (Views)',
  language: 'Kotlin',
  frameworkId: 'android-views',
  kind: 'mobile-app',
  manifests: ['settings.gradle', 'settings.gradle.kts', 'build.gradle', 'build.gradle.kts'],
  detect: (v) => androidMatch(v, false),
};
