import path from 'node:path';

// Runs from `prepack`, after the build: only verified/stable packs go into dist/packs,
// plus dist/packs/index.json (metadata of every pack, for `assess`). Experimental packs stay in the repo.
const { stagePacks } = await import(path.resolve('dist/src/core/packs/catalog.js'));
const r = stagePacks(path.resolve('.'), path.resolve('dist/packs'));
console.log(`packs: shipped [${r.shipped.join(', ')}], not shipped (experimental) [${r.skipped.join(', ')}]`);
