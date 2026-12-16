import { depFacts, ev, mergeDb } from '../lib.js';
import type { DatabaseInfo, Evidence } from '../types.js';
import type { DirView } from '../view.js';

/** Shared by the Python detectors. Internal. */

export function pyPackageManager(v: DirView): string {
  if (v.exists('uv.lock')) return 'uv';
  if (v.exists('poetry.lock') || /\[tool\.poetry\]/.test(v.text('pyproject.toml') ?? '')) return 'poetry';
  if (v.exists('Pipfile')) return 'pipenv';
  if (v.exists('pdm.lock')) return 'pdm';
  return 'pip';
}

/** `python x` run through the package manager's environment. */
export function pyRun(pm: string, cmd: string): string {
  if (pm === 'uv') return `uv run ${cmd}`;
  if (pm === 'poetry') return `poetry run ${cmd}`;
  if (pm === 'pipenv') return `pipenv run ${cmd}`;
  if (pm === 'pdm') return `pdm run ${cmd}`;
  return cmd;
}

export function pyInstall(v: DirView, pm: string): string {
  if (pm === 'uv') return 'uv sync';
  if (pm === 'poetry') return 'poetry install';
  if (pm === 'pipenv') return 'pipenv install --dev';
  if (pm === 'pdm') return 'pdm install';
  const req = v.first('requirements.txt', 'requirements/base.txt');
  return req ? `pip install -r ${req}` : 'pip install -e .';
}

const KNOWN = [
  'psycopg2',
  'psycopg2-binary',
  'psycopg',
  'asyncpg',
  'pymysql',
  'mysqlclient',
  'aiomysql',
  'aiosqlite',
  'pymongo',
  'motor',
  'redis',
  'sqlalchemy',
  'flask-sqlalchemy',
  'sqlmodel',
  'tortoise-orm',
  'peewee',
  'django-allauth',
  'djangorestframework-simplejwt',
  'flask-login',
  'flask-jwt-extended',
  'python-jose',
  'pyjwt',
  'fastapi-users',
  'authlib',
];

/** Database and auth facts from the Python manifests. */
export function pyFacts(v: DirView): { database?: DatabaseInfo; auth: string[]; evidence: Evidence[] } {
  const py = v.py();
  if (!py) return { auth: [], evidence: [] };
  const names = KNOWN.filter((n) => py.has(n));
  const f = depFacts(names, py.files[0]);
  const urlEnv =
    names.length && /DATABASE_URL/.test(['.env.example', 'README.md'].map((x) => v.text(x) ?? '').join('\n'))
      ? 'DATABASE_URL'
      : undefined;
  return {
    database: f.database ? mergeDb(f.database, urlEnv ? { engines: [], urlEnv } : undefined) : undefined,
    auth: f.auth,
    evidence: f.evidence.map((e) => ev(e.file, e.reason)),
  };
}

/** Version written next to the package in a requirements/pyproject line (`django==5.0.1`, `django = "^5.0"`). */
export function pyVersion(v: DirView, name: string): string | undefined {
  const py = v.py();
  if (!py) return undefined;
  const n = name.replace(/[-_.]/g, '[-_.]');
  for (const f of py.files) {
    const m = new RegExp(
      `${n}\\s*(?:\\[[^\\]]*\\])?\\s*(?:[=~<>!]=?|=\\s*["'][~^>=<]*)\\s*["']?([0-9][\\w.]*)`,
      'i',
    ).exec(v.text(f) ?? '');
    if (m) return m[1];
  }
  return undefined;
}

/** Python source files (bounded) whose text matches `re`. */
export function pyFilesMatching(v: DirView, re: RegExp, limit = 6): string[] {
  const out: string[] = [];
  for (const f of v.find(['.py'], { limit: 300, maxDepth: 4 })) {
    if (out.length >= limit) break;
    if (/(^|\/)(tests?|migrations)\//.test(f)) continue;
    if (re.test(v.text(f) ?? '')) out.push(f);
  }
  return out;
}

/** `app/main.py` -> `app.main` */
export const pyModule = (file: string): string =>
  file
    .replace(/\.py$/, '')
    .replace(/\/__init__$/, '')
    .replace(/\//g, '.');
