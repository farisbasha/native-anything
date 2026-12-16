import type { Detector } from '../types.js';
import { androidMatch } from './android-common.js';

export const jetpackCompose: Detector = {
  id: 'jetpack-compose',
  title: 'Android (Jetpack Compose)',
  language: 'Kotlin',
  frameworkId: 'jetpack-compose',
  kind: 'mobile-app',
  supersedes: ['android-views'],
  manifests: ['settings.gradle', 'settings.gradle.kts', 'build.gradle', 'build.gradle.kts'],
  detect: (v) => androidMatch(v, true),
};
