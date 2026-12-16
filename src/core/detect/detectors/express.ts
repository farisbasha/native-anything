import type { Detector } from '../types.js';
import { nodeServer } from './node-server.js';

export const express: Detector = {
  id: 'express',
  title: 'Express',
  language: 'TypeScript',
  frameworkId: 'express',
  kind: 'backend',
  manifests: ['package.json'],
  detect: (v) => nodeServer(v, ['express'], /\b(app|router)\.(get|post|put|patch|delete|use)\(\s*['"`]/),
};
