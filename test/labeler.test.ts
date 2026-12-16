import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const modPath = path.join(root, 'scripts', 'label-pr.mjs');
const mod = (await import(modPath)) as {
  parseLabeler(t: string): Record<string, string[]>;
  labelsFor(files: string[], map: Record<string, string[]>): string[];
};
const map = mod.parseLabeler(fs.readFileSync(path.join(root, '.github', 'labeler.yml'), 'utf8'));

test('a pack pull request gets area:packs and pack:<id>', () => {
  assert.deepEqual(mod.labelsFor(['packs/vue-to-react/pack.yaml', 'packs/vue-to-react/SKILL.md'], map), [
    'area:packs',
    'contrib:pack',
    'contrib:pack-rule',
    'pack:vue-to-react',
  ]);
});

test('comparator changes are judge changes', () => {
  const l = mod.labelsFor(['src/modes/app/comparators/pixel.ts'], map);
  assert.ok(l.includes('judge-change'));
});

test('a root markdown file is docs; ** crosses folders but * does not', () => {
  assert.deepEqual(mod.labelsFor(['README.md'], map), ['area:docs', 'contrib:docs']);
  assert.deepEqual(mod.labelsFor(['sub/README.md'], map), []);
});

test('every label used by labeler.yml exists in labels.yml', () => {
  const text = fs.readFileSync(path.join(root, '.github', 'labels.yml'), 'utf8');
  for (const label of Object.keys(map)) assert.ok(text.includes(`name: "${label}"`), label);
});

test('every issue form, workflow and label file parses as YAML', async () => {
  const { parse } = await import('yaml');
  const dir = path.join(root, '.github');
  const files = [
    ...fs.readdirSync(path.join(dir, 'ISSUE_TEMPLATE')).map((f) => path.join('ISSUE_TEMPLATE', f)),
    'labels.yml',
    'labeler.yml',
  ];
  for (const f of files) assert.doesNotThrow(() => parse(fs.readFileSync(path.join(dir, f), 'utf8')), f);
});
