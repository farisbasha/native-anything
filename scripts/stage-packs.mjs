import { spawnSync } from 'node:child_process';
import path from 'node:path';

// Runs from `prepack`, after the build: only verified/stable packs go into dist/packs, plus dist/packs/index.json
// (metadata of every pack, for `assess`). Experimental packs stay in the repo.
// Status comes from the proof ledger (the `proofs` branch): without it nothing would ship, so it is pulled here and a
// missing ledger stops the packaging (RWA_ALLOW_NO_LEDGER=1 packages only the index, for local experiments).
const root = path.resolve('.');
const mod = (f) => import(path.resolve(`dist/src/core/${f}`));
const { resolveLedgerDir } = await mod('ledger/ledger.js');
if (!resolveLedgerDir(root)) spawnSync('node', ['dist/src/cli.js', 'ledger', 'pull'], { stdio: 'inherit' });
if (!resolveLedgerDir(root) && process.env.RWA_ALLOW_NO_LEDGER !== '1') {
  console.error('no proof ledger: run `node dist/src/cli.js ledger pull`, set RWA_LEDGER=<dir>, or RWA_ALLOW_NO_LEDGER=1 to ship no packs');
  process.exit(1);
}
const { stagePacks } = await mod('packs/catalog.js');
const r = stagePacks(root, path.resolve('dist/packs'));
console.log(`packs: shipped [${r.shipped.join(', ')}], not shipped (experimental) [${r.skipped.join(', ')}]`);
