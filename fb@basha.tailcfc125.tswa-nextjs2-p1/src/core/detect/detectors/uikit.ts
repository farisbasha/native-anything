import type { Detector } from '../types.js';
import { appleMatch, swiftFiles, xcodeProject } from './swift-common.js';

export const uikit: Detector = {
  id: 'uikit',
  title: 'UIKit',
  language: 'Swift',
  frameworkId: 'uikit',
  kind: 'mobile-app',
  supersedes: ['swift-package'],
  manifests: ['*.xcodeproj'],
  detect(v) {
    if (!xcodeProject(v)) return undefined;
    const entry = swiftFiles(v).find((f) => /UIApplicationDelegate|UIApplicationMain/.test(v.text(f) ?? ''));
    return entry ? appleMatch(v, 'uikit', entry) : undefined;
  },
};
