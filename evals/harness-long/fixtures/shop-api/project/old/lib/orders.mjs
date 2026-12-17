import { findCart } from './carts.mjs';
import { price } from './pricing.mjs';
import { db, tick } from './store.mjs';

const NEXT = { placed: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: [], cancelled: [] };

const view = (o) => {
  const { history, ...rest } = o;
  return { ...rest, changes: history.length };
};

export const routes = [
  [
    'POST',
    /^\/api\/orders$/,
    ({ body, headers }) => {
      const key = headers['idempotency-key'];
      if (key && db.idempotency[key]) return [200, { order: view(db.idempotency[key]), replayed: true }];
      const cart = findCart(String(body.cart ?? '').slice(1));
      if (!cart) return [422, { errors: { cart: ['not found'] } }];
      if (!cart.lines.length) return [422, { errors: { cart: ['is empty'] } }];
      for (const l of cart.lines) {
        const p = db.products.find((x) => x.sku === l.sku);
        if (p.stock < l.qty) return [409, { error: 'not enough stock', sku: l.sku }];
      }
      for (const l of cart.lines) db.products.find((x) => x.sku === l.sku).stock -= l.qty;
      const at = tick();
      const o = {
        number: `${at.getUTCFullYear()}-${db.nextOrder++}`,
        customer: cart.customer,
        status: 'placed',
        lines: cart.lines.map((l) => ({ ...l })),
        price: price(cart, body),
        note: body.note?.slice(0, 12),
        placedAt: at,
        history: [],
      };
      cart.lines = [];
      db.orders.push(o);
      if (key) db.idempotency[key] = o;
      return [201, { order: view(o) }];
    },
  ],
  [
    'GET',
    /^\/api\/orders$/,
    ({ query }) => {
      const want = query.getAll('status');
      const list = db.orders.filter((o) => !want.length || want.includes(o.status));
      return [200, { orders: list.map(view), count: list.length }];
    },
  ],
  [
    'GET',
    /^\/api\/orders\/(\d{4}-\d+)$/,
    ({ params }) => {
      const o = db.orders.find((x) => x.number === params[0]);
      return o ? [200, { order: view(o), history: o.history }] : [404, { error: 'no such order' }];
    },
  ],
  [
    'POST',
    /^\/api\/orders\/(\d{4}-\d+)\/status$/,
    ({ params, body }) => {
      const o = db.orders.find((x) => x.number === params[0]);
      if (!o) return [404, { error: 'no such order' }];
      if (!NEXT[o.status].includes(body.to)) return [409, { error: `cannot go from ${o.status} to ${body.to}` }];
      o.history.push({ from: o.status, to: body.to, at: tick() });
      o.status = body.to;
      // a cancelled order gives its stock back
      if (body.to === 'cancelled') for (const l of o.lines) db.products.find((x) => x.sku === l.sku).stock += l.qty;
      return [200, { order: view(o) }];
    },
  ],
];
