// The stylesheet of the original (the web archive's copy of demo.productionready.io/main.css, see packs/angularjs-to-angular/proof/PREREG.md) is not stored
// twice: the build copies ../assets/main.css into public/ and checks its sha256, the same check build-original.sh makes.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SHA256 = '173e454a97320144c76aa911116c5b4fc634fa0b4dd9471d32803da3a795cf45';
const from = path.join(import.meta.dirname, '..', '..', 'assets', 'main.css');
const to = path.join(import.meta.dirname, '..', 'public', 'main.css');
const body = fs.readFileSync(from);
const got = createHash('sha256').update(body).digest('hex');
if (got !== SHA256) throw new Error(`main.css: sha256 ${got}, expected ${SHA256}`);
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.writeFileSync(to, body);
