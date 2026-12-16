import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const reactNative: Detector = {
  id: 'react-native',
  title: 'React Native',
  language: 'TypeScript',
  frameworkId: 'react-native-expo',
  kind: 'mobile-app',
  supersedes: ['react-web'],
  manifests: ['package.json'],
  detect(v) {
    return jsMatch(v, {
      deps: ['react-native'],
      kind: 'mobile-app',
      platforms: ['ios', 'android'],
      entrypoints: ['index.js', 'index.ts', 'App.tsx', 'App.js'],
      routes: { source: 'rwa-inventory', files: [], command: 'rwa inventory .' },
      commands: { run: 'npx react-native run-ios', build: 'npx react-native build-android' },
      defaultPort: 8081,
      features: ['bare'],
      extra: [
        ...found(v, 'native iOS project', 'ios/Podfile'),
        ...found(v, 'native Android project', 'android/build.gradle', 'android/build.gradle.kts'),
      ],
      owns: ['android', 'ios'],
    });
  },
};
