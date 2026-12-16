import { db } from './store.mjs';

const view = (p) => ({ ...p, available: p.stock > 0 });

export const routes = [
  [
    'GET',
    /^\/api\/products$/,
    ({ query }) => {
      let list = db.products.map(view);
      const q = query.get('q');
      if (q) list = list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.tags.includes(q));
      if (query.get('category')) list = list.filter((p) => p.category === query.get('category'));
      const max = parseFloat(query.get('maxPrice'));
      if (max) list = list.filter((p) => p.price <= max);
      const sort = query.get('sort');
      if (sort === 'name') list.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      if (sort === 'price') list.sort((a, b) => a.price - b.price);
      if (sort === '-price') list.sort((a, b) => b.price - a.price);
      if (sort === 'stock') list.sort((a, b) => (String(a.stock) < String(b.stock) ? -1 : 1));
      const total = list.length;
      const limit = Math.min(parseInt(query.get('limit'), 10) || 5, 50);
      const page = parseInt(query.get('page'), 10) || 1;
      const items = list.slice((page - 1) * limit, page * limit);
      return [200, { items, total, page, pages: Math.ceil(total / limit) }];
    },
  ],
  [
    'GET',
    /^\/api\/products\/([^/]+)$/,
    ({ params }) => {
      const p = db.products.find((x) => x.sku === params[0].toLowerCase());
      return p ? [200, { product: view(p) }] : [404, { error: `no product ${params[0]}` }];
    },
  ],
  [
    'PATCH',
    /^\/api\/products\/([^/]+)\/stock$/,
    ({ params, body }) => {
      const p = db.products.find((x) => x.sku === params[0]);
      if (!p) return [404, { error: `no product ${params[0]}` }];
      const delta = Number(body.delta);
      if (!Number.isInteger(delta)) return [422, { errors: { delta: ['must be a whole number'] } }];
      p.stock = Math.max(0, p.stock + delta);
      return [200, { product: view(p) }];
    },
  ],
];
