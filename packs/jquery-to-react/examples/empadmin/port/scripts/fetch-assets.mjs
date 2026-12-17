// The original's stylesheets, glyph fonts and favicon are not stored in this repository: the build fetches them from the commit the
// proof pins and checks each sha256 (Bootstrap 3.3.7 and pagination.js are MIT; the application's CSS is MIT). The logo is not
// fetched: both builds put the same neutral placeholder there (../placeholders). Writes public/ (git-ignored). Needs network access.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://raw.githubusercontent.com/asrinivas61/EmpAdmin_JqueryAjax/7c35f41d4bfc99274030a780ccf0dad2e982bc0b/EmpAdmin_jQueryAjax/';
const FILES = {
  'css/bootstrap-3.3.7-dist/css/bootstrap.css': '7e630d90c7234b0df1729f62b8f9e4bbfaf293d91a5a0ac46df25f2a6759e39a',
  'css/pagination/pagination.css': '7c5ab1449f6ae3cedb4133817e7e13f23909b7c20696b5734de6ae367b911d50',
  'css/empAdmin.css': 'af4911984056b09e8dd00171dc94dd3cef6efc27a2fff3af47072af9a43966c4',
  'img/employee.ico': 'bcb45473ec4291291dbdedff5959509b8bab6bc0625ac2b3397fe1a718e7cc43',
  'css/bootstrap-3.3.7-dist/fonts/glyphicons-halflings-regular.eot': '13634da87d9e23f8c3ed9108ce1724d183a39ad072e73e1b3d8cbf646d2d0407',
  'css/bootstrap-3.3.7-dist/fonts/glyphicons-halflings-regular.woff2': 'fe185d11a49676890d47bb783312a0cda5a44c4039214094e7957b4c040ef11c',
  'css/bootstrap-3.3.7-dist/fonts/glyphicons-halflings-regular.woff': 'a26394f7ede100ca118eff2eda08596275a9839b959c226e15439557a5a80742',
  'css/bootstrap-3.3.7-dist/fonts/glyphicons-halflings-regular.ttf': 'e395044093757d82afcb138957d06a1ea9361bdcf0b442d06a18a8051af57456',
  'css/bootstrap-3.3.7-dist/fonts/glyphicons-halflings-regular.svg': '42f60659d265c1a3c30f9fa42abcbb56bd4a53af4d83d316d6dd7a36903c43e5',
};
const dir = path.join(import.meta.dirname, '..', 'public');
for (const [name, sha] of Object.entries(FILES)) {
  const file = path.join(dir, name);
  if (fs.existsSync(file) && createHash('sha256').update(fs.readFileSync(file)).digest('hex') === sha) continue;
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`fetch ${name}: HTTP ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  const got = createHash('sha256').update(body).digest('hex');
  if (got !== sha) throw new Error(`${name}: sha256 ${got}, expected ${sha}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}
