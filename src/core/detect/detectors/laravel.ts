import { depFacts, ev, existing, mergeDb, openApiFiles } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

const ENGINES: Record<string, string> = {
  pgsql: 'postgres',
  mysql: 'mysql',
  mariadb: 'mysql',
  sqlite: 'sqlite',
  sqlsrv: 'sqlserver',
};

export const laravel: Detector = {
  id: 'laravel',
  title: 'Laravel',
  language: 'PHP',
  frameworkId: 'laravel',
  kind: 'backend',
  supersedes: ['vue', 'vue2', 'react-web', 'svelte', 'php'],
  manifests: ['composer.json'],
  detect(v) {
    const req = v.composer();
    const dep = req?.['laravel/framework'];
    if (!dep) return undefined;
    const names = Object.keys(req).sort();
    const facts = depFacts(names, 'composer.json');
    // .env.example only: never the real .env, and only the driver name, never a value that could be a secret.
    const conn = /^DB_CONNECTION=(\w+)/m.exec(v.text('.env.example') ?? '')?.[1];
    const routes = existing(v, ['routes/api.php', 'routes/web.php']);
    const oa = openApiFiles(v);
    return {
      language: 'PHP',
      version: cleanVersion(dep),
      kind: 'backend',
      platforms: ['server'],
      entrypoints: existing(v, ['artisan', 'public/index.php']),
      routes: oa.length
        ? { source: 'openapi', files: oa }
        : { source: routes.length ? 'files' : 'none', files: routes },
      commands: {
        install: 'composer install',
        run: 'php artisan serve --host=127.0.0.1 --port=8000',
        test: 'php artisan test',
        reset: 'php artisan migrate:fresh --seed',
      },
      ports: [8000],
      database: mergeDb({ engines: conn ? [ENGINES[conn] ?? conn] : [], orm: 'Eloquent' }, facts.database),
      auth: facts.auth,
      packageManager: 'composer',
      features: routes.includes('routes/api.php') ? ['api-routes'] : [],
      confidence: v.exists('artisan') ? 0.98 : 0.9,
      evidence: [
        ev('composer.json', 'dependency laravel/framework'),
        ...(v.exists('artisan') ? [ev('artisan', 'Laravel console')] : []),
        ...(conn ? [ev('.env.example', `DB_CONNECTION=${conn}`)] : []),
        ...facts.evidence,
      ],
    };
  },
};
