import { depFacts, ev, existing, filesMatching, mergeDb, routesFrom } from '../lib.js';
import type { Detector } from '../types.js';
import { cleanVersion } from '../view.js';

/**
 * CodeIgniter 3, from composer.json (`codeigniter/framework`, or the PHP 8 fork `pocketarc/codeigniter`) or, for an application
 * that ships the framework itself, from `system/core/CodeIgniter.php` (its `CI_VERSION`). CodeIgniter 4 (`codeigniter4/framework`) is
 * a different framework and is left to the PHP detector.
 */
export const codeigniter: Detector = {
  id: 'codeigniter',
  title: 'CodeIgniter 3',
  language: 'PHP',
  frameworkId: 'codeigniter',
  kind: 'backend',
  supersedes: ['php'],
  manifests: ['composer.json', 'system/core/CodeIgniter.php', 'application/config/config.php'],
  detect(v) {
    const req = v.composer() ?? {};
    const pkg = ['codeigniter/framework', 'pocketarc/codeigniter'].find((p) => req[p]);
    const core = v.text('system/core/CodeIgniter.php');
    const coreVersion = core ? /define\(\s*'CI_VERSION'\s*,\s*'([^']+)'/.exec(core)?.[1] : undefined;
    if (!pkg && !(coreVersion?.startsWith('3.') && v.exists('application/config/config.php')))
      return undefined;
    const facts = depFacts(Object.keys(req).sort(), 'composer.json');
    const dbConfig = v.text('application/config/database.php') ?? '';
    const driver = /\['dbdriver'\]\s*=\s*'(\w+)'/.exec(dbConfig)?.[1];
    const controllers = [
      ...filesMatching(v, ['.php'], /extends\s+(CI|MX|MY)_Controller\b/, 12, 'application/controllers'),
      ...filesMatching(v, ['.php'], /extends\s+\w+_Controller\b/, 12, 'application/modules'),
    ];
    return {
      language: 'PHP',
      version: pkg ? cleanVersion(req[pkg]) : coreVersion,
      kind: 'backend',
      platforms: ['server'],
      entrypoints: existing(v, ['index.php', 'public/index.php']),
      routes: routesFrom(v, [...existing(v, ['application/config/routes.php']), ...controllers]),
      commands: {
        install: pkg ? 'composer install' : undefined,
        run: 'php -S 127.0.0.1:8000',
      },
      ports: [8000],
      database: mergeDb(
        driver
          ? {
              engines: [driver === 'mysqli' || driver === 'pdo' ? 'mysql' : driver],
              orm: 'CodeIgniter Query Builder',
            }
          : undefined,
        facts.database,
      ),
      auth: facts.auth,
      packageManager: pkg ? 'composer' : undefined,
      features: [],
      confidence: pkg ? 0.93 : 0.85,
      evidence: [
        pkg
          ? ev('composer.json', `dependency ${pkg}`)
          : ev('system/core/CodeIgniter.php', `CI_VERSION ${coreVersion}`),
        ...facts.evidence,
      ],
    };
  },
};
