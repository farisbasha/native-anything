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

export const flask: Detector = {
  id: 'flask',
  title: 'Flask',
  language: 'Python',
  frameworkId: 'flask',
  kind: 'backend',
  manifests: ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py', 'requirements/base.txt'],
  detect(v) {
    const dep = v.py()?.has('flask');
    if (!dep) return undefined;
    const apps = pyFilesMatching(v, /\bFlask\(\s*__name__/, 2);
    const routes = pyFilesMatching(v, /@(\w+)\.(route|get|post|put|patch|delete)\(/, 12);
    const facts = pyFacts(v);
    const pm = pyPackageManager(v);
    const app = apps[0];
    const ports = portsIn(...apps.map((f) => v.text(f)));
    return {
      language: 'Python',
      version: pyVersion(v, 'flask'),
      kind: 'backend',
      platforms: ['server'],
      entrypoints: apps.slice(0, 1),
      routes: routesFrom(v, routes),
      commands: {
        install: pyInstall(v, pm),
        run: pyRun(pm, `flask${app ? ` --app ${pyModule(app)}` : ''} run --port ${ports[0] ?? 5000}`),
        test: pyRun(pm, 'pytest'),
      },
      ports: ports.length ? ports.slice(0, 2) : [5000],
      database: facts.database,
      auth: facts.auth,
      packageManager: pm,
      features: [],
      confidence: app ? 0.95 : 0.85,
      evidence: [
        ev(dep, 'dependency flask'),
        ...(app ? [ev(app, 'Flask(__name__) app')] : []),
        ...facts.evidence,
      ],
    };
  },
};
