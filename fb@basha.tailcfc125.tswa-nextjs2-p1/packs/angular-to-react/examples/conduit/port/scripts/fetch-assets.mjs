// The Conduit artwork is the RealWorld project's, not ours: packs do not carry third-party logos, so the build fetches it from the
// commit the Angular original pins (the `realworld` submodule) and checks its hash. Writes public/assets/conduit-logo.svg
// (git-ignored). Needs network access, like `npm ci`.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const URL =
  'https://raw.githubusercontent.com/realworld-apps/realworld/4248dbe042138a357578c15a655a38c12abba353/assets/media/conduit-logo.svg';
const SHA256 = '8a5dd9384eb3b399450ac6b4b141f07f79e0c386e8d5a3c4447539b3cad0f1b6';
const out = path.join(import.meta.dirname, '..', 'public', 'assets', 'conduit-logo.svg');

const res = await fetch(URL);
if (!res.ok) throw new Error(`fetch ${URL}: HTTP ${res.status}`);
const body = Buffer.from(await res.arrayBuffer());
const got = createHash('sha256').update(body).digest('hex');
if (got !== SHA256) throw new Error(`conduit-logo.svg: sha256 ${got}, expected ${SHA256}`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body);
