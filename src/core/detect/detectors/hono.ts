import type { Detector } from '../types.js';
import { nodeServer } from './node-server.js';

export const hono: Detector = {
  id: 'hono',
  title: 'Hono',
  language: 'TypeScript',
  frameworkId: 'hono',
  kind: 'backend',
  manifests: ['package.json'],
  detect: (v) =>
    nodeServer(v, ['hono'], /\b(app|api|route[rs]?)\.(get|post|put|patch|delete|route)\(\s*['"`]/),
};
