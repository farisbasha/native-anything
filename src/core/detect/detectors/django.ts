import { ev, mergeDb, openApiFiles } from '../lib.js';
import type { Detector, Evidence } from '../types.js';
import { pyFacts, pyFilesMatching, pyInstall, pyPackageManager, pyRun, pyVersion } from './py-common.js';

const ENGINES: Record<string, string> = {
  postgresql: 'postgres',
  postgresql_psycopg2: 'postgres',
  mysql: 'mysql',
  sqlite3: 'sqlite',
  oracle: 'oracle',
};

export const django: Detector = {
  id: 'django',
  title: 'Django',
  language: 'Python',
  frameworkId: 'django',
  kind: 'backend',
  supersedes: ['flask', 'fastapi', 'react-web', 'vue', 'vue2', 'svelte'],
  manifests: [
    'manage.py',
    'requirements.txt',
    'pyproject.toml',
    'Pipfile',
    'setup.py',
    'requirements/base.txt',
  ],
  detect(v) {
    const dep = v.py()?.has('django');
    const manage =
      v.exists('manage.py') && /django/i.test(v.text('manage.py') ?? '') ? 'manage.py' : undefined;
    if (!dep && !manage) return undefined;
    const evidence: Evidence[] = [];
    if (manage) evidence.push(ev('manage.py', 'Django management script'));
    if (dep) evidence.push(ev(dep, 'dependency django'));
    const settings = pyFilesMatching(v, /INSTALLED_APPS\s*=/, 2);
    const urls = pyFilesMatching(v, /urlpatterns\s*=/, 12);
    const st = settings.map((f) => v.text(f) ?? '').join('\n');
    const engine = /django\.db\.backends\.(\w+)/.exec(st)?.[1];
    const dbUrl = /dj_database_url|env\.db\(|DATABASE_URL/.test(st);
    if (settings[0]) evidence.push(ev(settings[0], 'Django settings (INSTALLED_APPS)'));
    if (engine) evidence.push(ev(settings[0], `database engine ${engine}`));
    const facts = pyFacts(v);
    const auth = [...facts.auth];
    if (/django\.contrib\.auth/.test(st)) auth.unshift('django-auth');
    if (/rest_framework/.test(st) && !auth.includes('jwt') && /TokenAuthentication/.test(st))
      auth.push('drf-token');
    const pm = pyPackageManager(v);
    const oa = openApiFiles(v);
    return {
      language: 'Python',
      version: pyVersion(v, 'django'),
      kind: 'backend',
      platforms: ['server'],
      entrypoints: [...(manage ? [manage] : []), ...settings.slice(0, 1)],
      routes: oa.length
        ? { source: 'openapi', files: oa }
        : { source: urls.length ? 'files' : 'none', files: urls },
      commands: {
        install: pyInstall(v, pm),
        run: pyRun(pm, 'python manage.py runserver 0.0.0.0:8000'),
        test: pyRun(pm, 'python manage.py test'),
        reset: pyRun(pm, 'python manage.py flush --no-input && python manage.py migrate'),
      },
      ports: [8000],
      database: mergeDb(
        engine || dbUrl
          ? {
              engines: engine ? [ENGINES[engine] ?? engine] : [],
              orm: 'Django ORM',
              ...(dbUrl ? { urlEnv: 'DATABASE_URL' } : {}),
            }
          : { engines: [], orm: 'Django ORM' },
        facts.database,
      ),
      auth: [...new Set(auth)],
      packageManager: pm,
      features: /rest_framework/.test(st) ? ['django-rest-framework'] : [],
      confidence: manage && dep ? 0.97 : 0.88,
      evidence: [...evidence, ...facts.evidence],
    };
  },
};
