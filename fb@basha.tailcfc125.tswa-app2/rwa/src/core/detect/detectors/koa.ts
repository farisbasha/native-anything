import type { Detector } from '../types.js';
import { nodeServer } from './node-server.js';

export const koa: Detector = {
  id: 'koa',
  title: 'Koa',
  language: 'TypeScript',
  frameworkId: 'koa',
  kind: 'backend',
  manifests: ['package.json'],
  detect: (v) => nodeServer(v, ['koa'], /\brouter\.(get|post|put|patch|delete|all)\(\s*['"`]/),
};
