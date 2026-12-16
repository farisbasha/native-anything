import type { Detector } from '../types.js';
import { nodeServer } from './node-server.js';

export const fastify: Detector = {
  id: 'fastify',
  title: 'Fastify',
  language: 'TypeScript',
  frameworkId: 'fastify',
  kind: 'backend',
  manifests: ['package.json'],
  detect: (v) =>
    nodeServer(
      v,
      ['fastify'],
      /\b(fastify|app|server|instance)\.(get|post|put|patch|delete|route|register)\(/,
    ),
};
