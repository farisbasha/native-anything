// The original's stylesheets are not stored in this repository: the build fetches them from the commit the proof pins and checks
// each sha256. They are the original's files, unchanged (Bootstrap 4.3.1, MIT; the application's own CSS, MIT). Needs network
// access, like `npm ci`. Writes public/css/ (git-ignored).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://raw.githubusercontent.com/an-apluss/job-listing/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/css/';
const FILES = {
  'bootstrap.min.css': '60b19e5da6a9234ff9220668a5ec1125c157a268513256188ee80f2d2c8d8d36',
  'app.css': '9a4dded3cf391fdf44259d6d8091dd48875153e15de6d5295a41f8c64c27c60e',
  'index.css': '0b3aa1f1b9d35c61f3f3d488d97f3173badb581e0dcde57cb67984cc377be342',
  'single.css': '85d1b3ff39a3ffe678b754449a172004412159bef2070255058c2e9a31e473be',
  'dashboard.css': '20fd57f8939a1462a200d5d36d0dd01a1f50620708948dbef2759486b5f0966a',
};
const dir = path.join(import.meta.dirname, '..', 'public', 'css');
fs.mkdirSync(dir, { recursive: true });
for (const [name, sha] of Object.entries(FILES)) {
  const file = path.join(dir, name);
  if (fs.existsSync(file) && createHash('sha256').update(fs.readFileSync(file)).digest('hex') === sha) continue;
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`fetch ${name}: HTTP ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  const got = createHash('sha256').update(body).digest('hex');
  if (got !== sha) throw new Error(`${name}: sha256 ${got}, expected ${sha}`);
  fs.writeFileSync(file, body);
}
