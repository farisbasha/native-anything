/**
 * Stack playbooks (layer L3 of the harness, docs/harness.md): `stacks/<id>/DISCOVER.md`, `LEAVING.md`, `ARRIVING.md`.
 * DISCOVER tells the agent where a framework keeps its run command, routes, auth and seed so it can fill
 * `discovery.json`; LEAVING lists what the framework does implicitly that a port must keep; ARRIVING how to build a port
 * in it that the proof can start. Plain Markdown, shipped in the npm package. This module only finds the files.
 */
import fs from 'node:fs';
import path from 'node:path';

export const PLAYBOOK_FILES = ['DISCOVER.md', 'LEAVING.md', 'ARRIVING.md'] as const;
export type PlaybookFile = (typeof PLAYBOOK_FILES)[number];

/**
 * Detector framework id (`rwa detect`) -> playbook folder. Ids not listed use the folder of the same name; a family
 * folder covers several frameworks (`go`: Gin, Echo, Fiber).
 */
export const PLAYBOOK_FOR: Readonly<Record<string, string>> = {
  'react-native-expo': 'expo',
  spring: 'spring-boot',
  gin: 'go',
  echo: 'go',
  fiber: 'go',
  axum: 'rust',
  'actix-web': 'rust',
  nuxt: 'vue',
  'android-views': 'jetpack-compose',
};

/** The `stacks/` folder: the repository checkout, or the installed package (both have it at the root). */
export function stacksDir(): string {
  return path.resolve(import.meta.dirname, '../../../../stacks');
}

/** Playbook folder ids that exist, sorted. */
export function listPlaybooks(dir = stacksDir()): string[] {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'DISCOVER.md')))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

/** The playbook folder for a detected framework id, when one exists. */
export function playbookFor(frameworkId: string, dir = stacksDir()): string | undefined {
  const id = PLAYBOOK_FOR[frameworkId] ?? frameworkId;
  return listPlaybooks(dir).includes(id) ? id : undefined;
}

export function readPlaybook(id: string, file: PlaybookFile, dir = stacksDir()): string | undefined {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return undefined;
  try {
    return fs.readFileSync(path.join(dir, id, file), 'utf8');
  } catch {
    return undefined;
  }
}
