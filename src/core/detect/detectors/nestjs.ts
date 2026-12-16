import { filesMatching, routesFrom } from '../lib.js';
import type { Detector } from '../types.js';
import { found, jsMatch } from './js-common.js';

export const nestjs: Detector = {
  id: 'nestjs',
  title: 'NestJS',
  language: 'TypeScript',
  frameworkId: 'nestjs',
  kind: 'backend',
  supersedes: ['express', 'fastify'],
  manifests: ['package.json'],
  detect(v) {
    const controllers = filesMatching(
      v,
      ['.controller.ts'],
      /@Controller\(/,
      20,
      v.isDir('src') ? 'src' : '.',
    );
    return jsMatch(v, {
      deps: ['@nestjs/core'],
      kind: 'backend',
      platforms: ['server'],
      entrypoints: ['src/main.ts'],
      routes: routesFrom(v, controllers),
      portFiles: ['src/main.ts'],
      defaultPort: 3000,
      commands: { build: 'npx nest build', run: 'node dist/main.js' },
      features: [
        ...(v.pkg()?.deps['@nestjs/platform-fastify'] ? ['platform-fastify'] : []),
        ...(v.pkg()?.deps['@nestjs/swagger'] ? ['swagger'] : []),
      ],
      extra: found(v, 'Nest CLI config', 'nest-cli.json'),
    });
  },
};
