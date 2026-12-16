import { ev } from '../lib.js';
import type { Detector } from '../types.js';
import { pyInstall, pyPackageManager, pyRun } from './py-common.js';

/** Any Python project no framework detector claimed. */
export const python: Detector = {
  id: 'python',
  title: 'Python package',
  language: 'Python',
  frameworkId: 'python',
  kind: 'library',
  fallback: true,
  manifests: ['pyproject.toml', 'requirements.txt', 'setup.py', 'Pipfile', 'setup.cfg'],
  detect(v) {
    const py = v.py();
    if (!py) return undefined;
    const pm = pyPackageManager(v);
    return {
      language: 'Python',
      kind: 'library',
      commands: { install: pyInstall(v, pm), test: pyRun(pm, 'pytest') },
      packageManager: pm,
      confidence: 0.5,
      evidence: [ev(py.files[0], 'Python manifest without a known web framework')],
    };
  },
};
