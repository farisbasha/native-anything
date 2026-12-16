import { ev, jsCommands, jsLanguage, jsPackageManager } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

/** Any package.json no framework detector claimed: a library or a tool. */
export const node: Detector = {
  id: 'node',
  title: 'Node.js package',
  language: 'JavaScript',
  frameworkId: 'node',
  kind: 'library',
  fallback: true,
  manifests: ['package.json'],
  detect(v) {
    const pkg = v.pkg();
    if (!pkg) return undefined;
    const engines = (pkg.json.engines as Record<string, string> | undefined)?.node;
    return {
      language: jsLanguage(v),
      version: cleanVersion(engines),
      kind: 'library',
      platforms: [],
      commands: jsCommands(v),
      packageManager: jsPackageManager(v),
      confidence: 0.5,
      evidence: [
        ev('package.json', pkg.name ? `package ${pkg.name}` : 'package.json without a known framework'),
      ],
    };
  },
};
