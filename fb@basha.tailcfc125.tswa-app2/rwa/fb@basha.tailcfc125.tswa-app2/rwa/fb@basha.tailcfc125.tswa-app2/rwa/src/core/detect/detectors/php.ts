import { ev } from '../lib.js';
import type { Detector } from '../types.js';

export const php: Detector = {
  id: 'php',
  title: 'PHP (Composer) package',
  language: 'PHP',
  frameworkId: 'php',
  kind: 'library',
  fallback: true,
  manifests: ['composer.json'],
  detect(v) {
    if (!v.composer()) return undefined;
    return {
      kind: 'library',
      commands: {
        install: 'composer install',
        test:
          v.exists('vendor/bin/phpunit') || v.exists('phpunit.xml') || v.exists('phpunit.xml.dist')
            ? 'vendor/bin/phpunit'
            : undefined,
      },
      packageManager: 'composer',
      confidence: 0.5,
      evidence: [ev('composer.json', 'Composer manifest without a known framework')],
    };
  },
};
