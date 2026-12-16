import { ev } from '../lib.js';
import type { Detector } from '../types.js';

export const swiftPackage: Detector = {
  id: 'swift-package',
  title: 'Swift package',
  language: 'Swift',
  frameworkId: 'swift',
  kind: 'library',
  fallback: true,
  manifests: ['Package.swift'],
  detect(v) {
    const t = v.text('Package.swift');
    if (!t) return undefined;
    const tools = /swift-tools-version:\s*([\d.]+)/.exec(t)?.[1];
    return {
      version: tools ? `swift-tools ${tools}` : undefined,
      kind: 'library',
      commands: { build: 'swift build', test: 'swift test' },
      packageManager: 'swiftpm',
      confidence: 0.55,
      evidence: [ev('Package.swift', 'Swift package manifest')],
    };
  },
};
