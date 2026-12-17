import { ev, portsIn, routesFrom } from '../lib.js';
import type { Detector } from '../types.js';
import {
  pyFacts,
  pyFilesMatching,
  pyInstall,
  pyModule,
  pyPackageManager,
  pyRun,
  pyVersion,
} from './py-common.js';

export const fastapi: Detector = {
  id: 'fastapi',
  title: 'FastAPI',
  language: 'Python',
  frameworkId: 'fastapi',
  kind: 'backend',
  supersedes: ['flask'],
  manifests: ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py', 'requirements/base.txt'],
  detect(v) {
    const dep = v.py()?.has('fastapi');
    if (!dep) return undefined;
    const apps = pyFilesMatching(v, /=\s*FastAPI\(/, 2);
    const routes = pyFilesMatching(v, /@(\w+)\.(get|post|put|patch|delete|api_route)\(/, 12);
    const facts = pyFacts(v);
    const auth = [...facts.auth];
    if (
      pyFilesMatching(v, /OAuth2PasswordBearer|HTTPBearer|fastapi\.security/, 1).length &&
      !auth.includes('jwt')
    )
      auth.push('oauth2-bearer');
    const pm = pyPackageManager(v);
    const app = apps[0];
    const varName = app ? (/(\w+)\s*=\s*FastAPI\(/.exec(v.text(app) ?? '')?.[1] ?? 'app') : 'app';
    const ports = portsIn(...apps.map((f) => v.text(f)), v.text('Dockerfile'));
    return {
      language: 'Python',
      version: pyVersion(v, 'fastapi'),
      kind: 'backend',
      platforms: ['server'],
      entrypoints: apps.slice(0, 1),
      routes: routesFrom(v, routes),
      commands: {
        install: pyInstall(v, pm),
        run: pyRun(pm, `uvicorn ${app ? pyModule(app) : 'main'}:${varName} --port ${ports[0] ?? 8000}`),
        test: pyRun(pm, 'pytest'),
      },
      ports: ports.length ? ports.slice(0, 2) : [8000],
      database: facts.database,
      auth,
      packageManager: pm,
      features: ['openapi-served'],
      confidence: app ? 0.95 : 0.85,
      evidence: [
        ev(dep, 'dependency fastapi'),
        ...(app ? [ev(app, 'FastAPI() app')] : []),
        ...facts.evidence,
      ],
    };
  },
};
