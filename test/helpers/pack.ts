import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';

export const repo = path.resolve(import.meta.dirname, '../../..');
export const goldReport = path.join(repo, 'examples/streakly-swiftui/parity/parity-report.v0.json');
export const CI = 'https://github.com/farisbasha/rewrite-anything/actions/runs/123456';
export type Manifest = Record<string, unknown>;

let n = 0;

/** Fresh temp folder for one test file; remove it in `after`. */
export const tmpRoot = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-pack-'));

/** Builds a pack that passes every check at status "experimental" and returns its folder. */
export function makePack(root: string, edit?: (m: Manifest, dir: string) => void): string {
  const dir = path.join(root, `case${n++}`, 'alpha-to-beta');
  const w = (f: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  };
  const manifest: Manifest = {
    schema_version: 0,
    id: 'alpha-to-beta',
    title: 'Alpha to Beta',
    mode: 'app',
    from: { framework: 'alpha', tested_versions: ['Alpha 1'] },
    to: { framework: 'beta', tested_versions: ['Beta 2'] },
    status: 'experimental',
    maintainers: ['octocat'],
    examples: { licence: 'MIT', source: 'this repository' },
    proof: { report: 'proof/parity-report.v0.json', reproduced_in_ci: false },
  };
  w(
    'SKILL.md',
    '---\nname: rewrite-anything-alpha-to-beta\ndescription: Port an Alpha app to Beta one unit at a time. Use when asked to move Alpha code to Beta.\n---\n\n# Alpha to Beta\n\nRun `rwa parity home`.\n',
  );
  w('AGENTS.md', 'Use the alpha-to-beta pack: read SKILL.md first.\n');
  w('poster.json', '{"title":"Alpha to Beta"}');
  w(
    'mappings/README.md',
    '# Mappings\n\n| Mapping | Evidence |\n|---|---|\n| [a.md](a.md) | [note](../proof/README.md) |\n',
  );
  w('mappings/a.md', '# A\n\n## Rule\n\nWrite it like this.\n');
  w('checklists/pre.md', '# Before\n\n- Tests pass\n');
  w('examples/LICENSE.md', '# Licence\n\nThe sample is MIT licensed, see the source.\n');
  w('proof/README.md', '# Proof\n\nNothing yet.\n');
  fs.copyFileSync(goldReport, path.join(dir, 'proof', 'parity-report.v0.json'));
  edit?.(manifest, dir);
  w('pack.yaml', YAML.stringify(manifest));
  return dir;
}
