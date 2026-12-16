import { depFacts, ev, existing, filesMatching, mergeDb, routesFrom } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

export const symfony: Detector = {
  id: 'symfony',
  title: 'Symfony',
  language: 'PHP',
  frameworkId: 'symfony',
  kind: 'backend',
  supersedes: ['php'],
  manifests: ['composer.json'],
  detect(v) {
    const req = v.composer();
    const dep = req?.['symfony/framework-bundle'];
    if (!dep) return undefined;
    const facts = depFacts(Object.keys(req).sort(), 'composer.json');
    const doctrine = req['doctrine/orm'] || req['doctrine/doctrine-bundle'];
    const scheme = /^DATABASE_URL="?(\w+):/m.exec(v.text('.env.example') ?? '')?.[1];
    const controllers = filesMatching(v, ['.php'], /#\[Route\(|@Route\(/, 12, 'src');
    return {
      language: 'PHP',
      version: cleanVersion(dep),
      kind: 'backend',
      platforms: ['server'],
      entrypoints: existing(v, ['bin/console', 'public/index.php']),
      routes: routesFrom(v, [...existing(v, ['config/routes.yaml']), ...controllers]),
      commands: {
        install: 'composer install',
        run: 'php -S 127.0.0.1:8000 -t public',
        test: 'php bin/phpunit',
        reset: doctrine
          ? 'php bin/console doctrine:schema:drop --force && php bin/console doctrine:schema:create'
          : undefined,
      },
      ports: [8000],
      database: mergeDb(
        doctrine
          ? {
              engines: scheme ? [scheme === 'postgresql' ? 'postgres' : scheme] : [],
              orm: 'Doctrine',
              urlEnv: 'DATABASE_URL',
            }
          : undefined,
        facts.database,
      ),
      auth: facts.auth,
      packageManager: 'composer',
      features: [],
      confidence: v.exists('bin/console') ? 0.96 : 0.88,
      evidence: [ev('composer.json', 'dependency symfony/framework-bundle'), ...facts.evidence],
    };
  },
};
