import type { Detector } from '../types.js';
import { goMatch } from './go-common.js';

export const fiber: Detector = {
  id: 'fiber',
  title: 'Fiber',
  language: 'Go',
  frameworkId: 'fiber',
  kind: 'backend',
  manifests: ['go.mod'],
  detect: (v) => goMatch(v, 'github.com/gofiber/fiber', /\.(Get|Post|Put|Patch|Delete|Group)\(\s*"/),
};
