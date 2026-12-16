import { ev } from '../lib.js';
import type { Detector } from '../types.js';
import { goMod } from './go-common.js';

export const go: Detector = {
  id: 'go',
  title: 'Go module',
  language: 'Go',
  frameworkId: 'go',
  kind: 'library',
  fallback: true,
  manifests: ['go.mod'],
  detect(v) {
    const mod = goMod(v);
    if (!mod) return undefined;
    const main = v.exists('main.go') || v.isDir('cmd');
    return {
      version: mod.go,
      kind: main && /net\/http/.test(v.text('main.go') ?? '') ? 'backend' : 'library',
      commands: {
        install: 'go mod download',
        build: 'go build ./...',
        test: 'go test ./...',
        ...(main ? { run: 'go run .' } : {}),
      },
      packageManager: 'go',
      confidence: 0.5,
      evidence: [ev('go.mod', `module ${mod.module ?? '?'}`)],
    };
  },
};
