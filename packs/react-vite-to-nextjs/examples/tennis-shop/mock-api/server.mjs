#!/usr/bin/env node
// Offline API of the tennis shop proof: the routes of the original's Express backend that the states use, with made-up data.
// Both apps read it (the port also from its server). Usage: node server.mjs [port]   (default 18095)
// The original repository ships photos of brand products; they are not copied here: every picture is drawn by this file.
import http from 'node:http';
import zlib from 'node:zlib';

const port = Number(process.argv[2] ?? 18095);

const product = (n, name, brand, category, price, promotionPrice, stockQuantity, pictures, description) => ({
  _id: `65f0c0de00000000000000${String(n).padStart(2, '0')}`,
  name,
  price,
  promotionPrice,
  saving: Math.round(((price - promotionPrice) / price) * 100),
  description,
  category,
  brand,
  stockQuantity,
  imagesUrl: Array.from({ length: pictures }, (_, i) => `uploads/${name.toLowerCase().replace(/ /g, '-')}/${i}.png`),
  createdAt: '2026-01-10T08:00:00.000Z',
  updatedAt: '2026-01-10T08:00:00.000Z',
  __v: 0,
});
const products = [
  product(1, 'Baseline 98', 'Northcourt', 'Rakiety', 240, 199, 12, 3, 'A control frame with a 16x19 pattern & a soft grip.'),
  product(2, 'Topspin Pro', 'Northcourt', 'Rakiety', 280, 252, 4, 2, 'Open string bed for heavy spin.'),
  product(3, 'Junior Rally 25', 'Little Ace', 'Rakiety', 60, 45, 30, 1, 'Light racket for players from 8 to 10.'),
  product(4, 'Clay Runner', 'Redline', 'Obuwie', 130, 104, 18, 2, 'Herringbone sole for clay courts.'),
  product(5, 'Hard Court Glide', 'Redline', 'Obuwie', 150, 135, 7, 1, 'Cushioned shoe for hard courts.'),
];

// A small PNG writer: a racket (ring, strings, handle) or a shoe (two boxes) on a pale ground, one colour per picture.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
const W = 180;
const H = 240;
function picture(index, isShoe) {
  const ink = [[233, 102, 37], [36, 99, 180], [44, 130, 88], [150, 60, 140]][index % 4];
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = Math.hypot((x - 90) / 55, (y - 85) / 70);
      const racket = (e > 0.9 && e < 1) || (e <= 0.9 && (x % 11 === 0 || y % 11 === 0)) || (Math.abs(x - 90) < 7 && y > 154 && y < 225);
      const shoe = (y > 130 && y < 165 && x > 25 && x < 155) || (y > 85 && y <= 130 && x > 25 && x < 85);
      const c = (isShoe ? shoe : racket) ? ink : [246, 244, 240];
      raw.set(c, y * (W * 3 + 1) + 1 + x * 3);
    }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const users = {
  // the account behind the original's "Use test acount" button; a token the apps only decode, signed by nobody
  'test@example.com': { password: '1234', role: 'admin' },
  'player@example.com': { password: '1234', role: 'customer' },
};
const tokenOf = (email) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ _id: 'u1', email, role: users[email].role, iat: 1767225600 })}.offline`;

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const headers = {
    'access-control-allow-origin': req.headers.origin ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET,POST,PUT,DELETE',
    'access-control-allow-headers': 'Content-Type, Authorization',
  };
  const json = (status, body) => {
    res.writeHead(status, { ...headers, 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return res.writeHead(204, headers).end();
  if (req.method === 'POST' && pathname === '/user/login') {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const { email, password } = JSON.parse(body || '{}');
      if (!users[email]) return json(404, { message: 'User not found' });
      if (users[email].password !== password) return json(400, { message: 'Login data do not match' });
      json(200, { user: { email, role: users[email].role }, jwt: tokenOf(email) });
    });
    return;
  }
  if (req.method !== 'GET') return json(404, { message: 'not in the offline API' });
  if (pathname === '/products') return json(200, products);
  const category = /^\/products\/category\/([^/]+)$/.exec(pathname);
  if (category) {
    const c = decodeURIComponent(category[1]);
    const name = c.charAt(0).toUpperCase() + c.slice(1).toLowerCase(); // as the original's productController does
    return json(200, products.filter((p) => p.category === name));
  }
  const one = /^\/products\/([^/]+)$/.exec(pathname);
  if (one) {
    const p = products.find((x) => x._id === one[1]);
    return p ? json(200, p) : json(404, { message: 'Product not found' });
  }
  if (pathname.startsWith('/uploads/')) {
    const path = pathname.slice(1);
    const p = products.find((x) => x.imagesUrl.includes(path));
    if (p) {
      res.writeHead(200, { ...headers, 'content-type': 'image/png' });
      return res.end(picture(p.imagesUrl.indexOf(path) + products.indexOf(p), p.category === 'Obuwie'));
    }
  }
  json(404, { message: 'not found' });
});
server.listen(port, '127.0.0.1', () => console.log(`tennis shop mock api on http://127.0.0.1:${port}`));
