import { ev } from '../lib.js';
import type { Detector } from '../types.js';

/** TODO(adapter): one line saying what this detector recognises and from which file. */
export const {{camel}}: Detector = {
  id: '{{id}}',
  title: '{{title}}',
  language: 'TODO(adapter)',
  frameworkId: '{{id}}',
  kind: 'backend',
  manifests: ['{{id}}.manifest'],
  detect(v) {
    // TODO(adapter): read the real manifest of the stack (v.json, v.yaml, v.text, v.pkg(), v.py(), v.composer()...).
    // Read files only: never run project code. Return undefined when the folder is not this stack.
    const manifest = '{{id}}.manifest';
    if (!v.text(manifest)) return undefined;
    return {
      kind: 'backend',
      commands: { run: 'TODO(adapter)', test: 'TODO(adapter)' },
      ports: [8080],
      confidence: 0.9,
      evidence: [ev(manifest, 'TODO(adapter): why this file proves the stack')],
    };
  },
};
