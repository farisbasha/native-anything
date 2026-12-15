import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

import { buildCatalog, type CatalogEntry, loadPackIndex } from '../core/packs/catalog.js';

/** Package root: dist/src/mcp -> repo root (a checkout) or the npm package folder. */
export const packageRoot = (): string => path.resolve(import.meta.dirname, '../../..');

export interface PackBrief {
  id: string;
  title: string;
  mode: string;
  status: string;
  from: string;
  to: string;
  available: 'repo' | 'package' | 'index-only';
  path?: string;
}

/** Folder of a pack's files: the repo's packs/<id>, or the npm package's dist/packs/<id> (verified packs only). */
export function packDir(id: string, root = packageRoot()): string | undefined {
  for (const d of [path.join(root, 'packs', id), path.join(root, 'dist', 'packs', id)])
    if (/^[a-z0-9][a-z0-9-]*$/.test(id) && fs.existsSync(path.join(d, 'pack.yaml'))) return d;
  return undefined;
}

export function listPacks(root = packageRoot()): PackBrief[] {
  let entries: CatalogEntry[] | undefined;
  try {
    if (fs.existsSync(path.join(root, 'packs'))) entries = buildCatalog(root);
  } catch {
    /* an invalid pack must not hide the others: fall through to the index */
  }
  if (entries)
    return entries.map((e) => ({
      id: e.id,
      title: e.title,
      mode: e.mode,
      status: e.status,
      from: e.from.framework,
      to: `${e.to.framework}${e.to.platform ? ` (${e.to.platform})` : ''}`,
      available: 'repo',
      path: e.path,
    }));
  return loadPackIndex().map((p) => {
    const dir = packDir(p.id, root);
    return {
      id: p.id,
      title: p.title,
      mode: p.mode,
      status: p.status,
      from: p.from.framework,
      to: p.to.framework,
      available: dir ? 'package' : 'index-only',
      path: dir ? path.relative(root, dir) : undefined,
    };
  });
}

const read = (f: string): string | undefined => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : undefined);
const mdFiles = (d: string): string[] =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter((f) => f.endsWith('.md'))
        .sort()
    : [];

export interface PackShow {
  id: string;
  manifest: unknown;
  skill?: string;
  mappings: Record<string, string>;
  checklists: Record<string, string>;
  commands: unknown;
}

/** Everything an agent needs for one pair: the method (SKILL.md), mappings, checklists and the commands. */
export function showPack(id: string, sections?: string[], root = packageRoot()): PackShow {
  const dir = packDir(id, root);
  if (!dir) {
    const known = listPacks(root).map((p) => p.id);
    throw new Error(
      known.includes(id)
        ? `pack "${id}" is listed but its files are not in this install (experimental packs are not in the npm package): copy packs/${id} from https://github.com/farisbasha/rewrite-anything`
        : `unknown pack "${id}". Known: ${known.join(', ') || 'none'}`,
    );
  }
  const want = (s: string) => !sections?.length || sections.includes(s);
  const manifest = YAML.parse(fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8'));
  const load = (sub: string) =>
    Object.fromEntries(mdFiles(path.join(dir, sub)).map((f) => [f, read(path.join(dir, sub, f)) ?? '']));
  return {
    id,
    manifest: want('manifest') ? manifest : undefined,
    skill: want('skill') ? read(path.join(dir, 'SKILL.md')) : undefined,
    mappings: want('mappings') ? load('mappings') : {},
    checklists: want('checklists') ? load('checklists') : {},
    commands: want('manifest') ? manifest.commands : undefined,
  };
}
