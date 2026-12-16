import type { Detector } from '../types.js';
import { goMatch } from './go-common.js';

export const echo: Detector = {
  id: 'echo',
  title: 'Echo',
  language: 'Go',
  frameworkId: 'echo',
  kind: 'backend',
  manifests: ['go.mod'],
  detect: (v) => goMatch(v, 'github.com/labstack/echo', /\.(GET|POST|PUT|PATCH|DELETE|Group)\(\s*"/),
};
