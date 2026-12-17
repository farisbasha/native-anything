import type { Detector } from '../types.js';
import { goMatch } from './go-common.js';

export const gin: Detector = {
  id: 'gin',
  title: 'Gin',
  language: 'Go',
  frameworkId: 'gin',
  kind: 'backend',
  manifests: ['go.mod'],
  detect: (v) => goMatch(v, 'github.com/gin-gonic/gin', /\.(GET|POST|PUT|PATCH|DELETE|Group)\(\s*"/),
};
