// Stages the engine and its data files into public/, as the original's vite.config.mts does before its own build
// (stagePublicData and the kcab step): the engine (packages/loot-core) is built by its own Vite config, unchanged, into
// lib-dist/browser and copied to public/kcab; the migrations, the default database and the sql.js wasm go to public/data and
// public/, with the index of data files the engine reads. Prints the worker's hash (REACT_APP_BACKEND_WORKER_HASH).
// Run from packages/desktop-client: node next/stage-engine.mjs
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defaultDbPath, migrationsDir, sqlWasmPath } from '@actual-app/core/default-filesystem';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lootCoreRoot = path.resolve(here, '../loot-core');
const lootCoreOutDir = path.resolve(lootCoreRoot, 'lib-dist/browser');
const publicDir = path.resolve(here, 'public');
const publicDataDir = path.resolve(publicDir, 'data');
const publicKcabDir = path.resolve(publicDir, 'kcab');

// the engine, built by its own config (vite is a dev dependency of the workspace)
const vite = path.resolve(here, '../../node_modules/vite/bin/vite.js');
execFileSync(process.execPath, [vite, 'build', '--config', 'vite.config.mts', '--mode', 'production'], {
  cwd: lootCoreRoot,
  stdio: ['ignore', 'ignore', 'inherit'],
});
const hash = (await readdir(lootCoreOutDir)).map((f) => f.match(/^kcab\.worker\.(.+)\.js$/)?.[1]).find(Boolean);
if (!hash) throw new Error(`no kcab.worker.<hash>.js in ${lootCoreOutDir}`);
await rm(publicKcabDir, { recursive: true, force: true });
await cp(lootCoreOutDir, publicKcabDir, { recursive: true });
await rm(path.join(publicKcabDir, 'stats.json'), { force: true });

// the data files (same list and filter as the original's DATA_FILE_EXTENSIONS)
await mkdir(publicDataDir, { recursive: true });
await rm(path.resolve(publicDataDir, 'migrations'), { recursive: true, force: true });
await Promise.all([
  cp(migrationsDir, path.resolve(publicDataDir, 'migrations'), { recursive: true }),
  cp(defaultDbPath, path.resolve(publicDataDir, 'default-db.sqlite')),
  cp(sqlWasmPath, path.resolve(publicDir, 'sql-wasm.wasm')),
]);
const entries = await readdir(publicDataDir, { recursive: true, withFileTypes: true });
const files = entries
  .filter((e) => e.isFile())
  .map((e) => path.relative(publicDataDir, path.join(e.parentPath, e.name)).replaceAll(path.sep, '/'))
  .filter((f) => !f.split('/').some((part) => part.startsWith('.')))
  .filter((f) => ['.sql', '.js', '.sqlite'].includes(path.extname(f)))
  .sort();
await writeFile(path.resolve(publicDir, 'data-file-index.txt'), `${files.join('\n')}\n`);
process.stdout.write(hash);
