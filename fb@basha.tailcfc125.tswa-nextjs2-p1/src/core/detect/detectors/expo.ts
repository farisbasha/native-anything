import { existing } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsDep, jsMatch } from './js-common.js';

export const expo: Detector = {
  id: 'expo',
  title: 'Expo (React Native)',
  language: 'TypeScript',
  frameworkId: 'react-native-expo',
  kind: 'mobile-app',
  supersedes: ['react-native', 'react-web'],
  manifests: ['package.json'],
  detect(v) {
    const router = jsDep(v, 'expo-router');
    const appDir = ['app', 'src/app'].find((d) => v.isDir(d));
    const web = jsDep(v, 'react-native-web');
    return jsMatch(v, {
      deps: ['expo'],
      kind: 'mobile-app',
      platforms: ['ios', 'android', ...(web ? ['web'] : [])],
      entrypoints: [
        ...(router && appDir ? existing(v, [`${appDir}/_layout.tsx`, `${appDir}/_layout.js`]) : []),
        'App.tsx',
        'App.js',
        'index.ts',
        'index.js',
      ],
      routes: {
        source: 'rwa-inventory',
        files: router && appDir ? [appDir] : [],
        command: 'rwa inventory .',
      },
      commands: { run: 'npx expo start', build: 'npx expo prebuild' },
      defaultPort: 8081,
      features: [
        ...(router ? ['expo-router'] : []),
        ...(jsDep(v, '@react-navigation/native') ? ['react-navigation'] : []),
      ],
      extra: found(v, 'Expo app config', 'app.json', 'app.config.ts', 'app.config.js'),
      owns: ['android', 'ios'],
    });
  },
};
