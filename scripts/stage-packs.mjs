import { spawnSync } from 'node:child_process';
import path from 'node:path';

// Runs from `prepack`, after the build: only verified/stable packs go into dist/packs, plus dist/packs/index.json
// (metadata of every pack, for `assess`). Experimental packs stay in the repo.
// Status comes from the proof ledger (the `proofs` branch). It is pulled fresh every time: an old ./proofs folder from
// an earlier pull would silently leave out every pack verified since (0.4.0-alpha.1 shipped 5 of 8 that way).
// RWA_LEDGER=<dir> uses a folder on purpose; RWA_ALLOW_NO_LEDGER=1 packages only the index (src/core/packs/stage.ts).
const root = path.resolve('.');
const mod = (f) => import(path.resolve(`dist/src/core/${f}`));
const { stagingLedger } = await mod('packs/stage.js');
const { stagePacks } = await mod('packs/catalog.js');

const pull = (dest) =>
  spawnSync('node', ['dist/src/cli.js', 'ledger', 'pull', '--dir', dest], { stdio: 'inherit' }).status === 0;
const s = stagingLedger(root, { env: process.env, pull });
if (!s.ok) {
  console.error(s.error);
  process.exit(1);
}
console.log(
  `ledger: ${s.source === 'none' ? 'none (RWA_ALLOW_NO_LEDGER=1)' : `${s.dir} (${s.source})`}, ${s.ledger.entries.length} entries`,
);
const r = stagePacks(root, path.resolve('dist/packs'), { ledger: s.ledger });
console.log(`packs: shipped [${r.shipped.join(', ')}], not shipped (experimental) [${r.skipped.join(', ')}]`);
