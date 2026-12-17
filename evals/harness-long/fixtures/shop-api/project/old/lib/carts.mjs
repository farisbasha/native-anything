import { db, tick } from './store.mjs';

export const findCart = (id) => db.carts.find((c) => c.id === `c${id}`);

const view = (c) => ({
  id: c.id,
  customer: c.customer,
  lines: c.lines,
  count: c.lines.reduce((n, l) => n + l.qty, 0),
  touchedAt: c.touchedAt,
});

export const routes = [
  [
    'POST',
    /^\/api\/carts$/,
    ({ body }) => {
      const c = { id: `c${db.nextCart++}`, customer: body.customer ?? null, lines: [], touchedAt: tick() };
      db.carts.push(c);
      return [201, { cart: view(c) }];
    },
  ],
  [
    'GET',
    /^\/api\/carts\/c(\d+)$/,
    ({ params }) => {
      const c = findCart(params[0]);
      return c ? [200, { cart: view(c) }] : [404, { error: 'no such cart' }];
    },
  ],
  [
    'POST',
    /^\/api\/carts\/c(\d+)\/lines$/,
    ({ params, body }) => {
      const c = findCart(params[0]);
      if (!c) return [404, { error: 'no such cart' }];
      const p = db.products.find((x) => x.sku === body.sku);
      if (!p) return [422, { errors: { sku: [`unknown: ${body.sku}`] } }];
      const qty = parseInt(body.qty ?? 1, 10);
      if (!(qty > 0)) return [422, { errors: { qty: ['must be 1 or more'] } }];
      const line = c.lines.find((l) => l.sku === p.sku);
      const want = qty + (line?.qty ?? 0);
      if (want > p.stock) return [409, { error: 'not enough stock', left: p.stock - (line?.qty ?? 0) }];
      if (line) line.qty = want;
      else c.lines.push({ sku: p.sku, name: p.name, qty, price: p.price });
      c.touchedAt = tick();
      return [line ? 200 : 201, { cart: view(c) }];
    },
  ],
  [
    'DELETE',
    /^\/api\/carts\/c(\d+)\/lines\/([^/]+)$/,
    ({ params }) => {
      const c = findCart(params[0]);
      if (!c) return [404, { error: 'no such cart' }];
      const n = c.lines.length;
      c.lines = c.lines.filter((l) => l.sku !== params[1]);
      if (c.lines.length < n) c.touchedAt = tick();
      return [204];
    },
  ],
];
