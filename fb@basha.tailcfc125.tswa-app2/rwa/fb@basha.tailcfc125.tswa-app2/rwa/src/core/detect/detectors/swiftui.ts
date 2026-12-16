import type { Detector } from '../types.js';
import { appleMatch, swiftFiles, xcodeProject } from './swift-common.js';

export const swiftui: Detector = {
  id: 'swiftui',
  title: 'SwiftUI',
  language: 'Swift',
  frameworkId: 'swiftui',
  kind: 'mobile-app',
  supersedes: ['uikit', 'swift-package'],
  manifests: ['*.xcodeproj', 'Package.swift', 'project.yml', 'Project.swift', 'Info.plist'],
  detect(v) {
    if (!xcodeProject(v) && !v.first('Package.swift', 'project.yml', 'Project.swift', 'Info.plist'))
      return undefined;
    const entry = swiftFiles(v).find((f) => {
      const t = v.text(f) ?? '';
      return /import SwiftUI/.test(t) && /@main\s+struct\s+\w+\s*:\s*App\b/.test(t);
    });
    return entry ? appleMatch(v, 'swiftui', entry) : undefined;
  },
};
