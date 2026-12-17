import { cents, fixed } from './money.mjs';
import { db } from './store.mjs';

const sold = () => db.orders.filter((o) => o.status !== 'cancelled');

export const routes = [
  [
    'GET',
    /^\/api\/reports\/daily$/,
    ({ query }) => {
      const days = {};
      for (const o of sold()) {
        const d = o.placedAt.toISOString().slice(0, 10);
        days[d] ??= { orders: 0, revenue: 0, items: 0 };
        days[d].orders++;
        days[d].revenue += o.price.total;
        days[d].items += o.lines.reduce((n, l) => n + l.qty, 0);
      }
      const from = query.get('from') ?? '';
      const rows = Object.entries(days)
        .filter(([d]) => d >= from)
        .map(([date, x]) => ({ date, ...x, revenue: cents(x.revenue), average: cents(x.revenue / x.orders) }));
      return [200, { days: rows }];
    },
  ],
  [
    'GET',
    /^\/api\/reports\/categories$/,
    () => {
      const by = {};
      for (const o of sold())
        for (const l of o.lines) {
          const cat = db.products.find((p) => p.sku === l.sku).category;
          by[cat] = (by[cat] ?? 0) + l.price * l.qty;
        }
      const sum = Object.values(by).reduce((a, b) => a + b, 0);
      const rows = Object.entries(by)
        .sort((a, b) => b[1] - a[1])
        .map(([category, v]) => ({ category, revenue: cents(v), share: Math.round((v / sum) * 1000) / 10 }));
      return [200, { categories: rows, total: cents(sum) }];
    },
  ],
  [
    'GET',
    /^\/api\/reports\/orders\.csv$/,
    () => {
      const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
      const lines = db.orders.map((o) =>
        [o.number, o.status, o.customer, o.lines.map((l) => `${l.qty}x ${l.name}`).join('; '), fixed(o.price.total), o.note]
          .map(esc)
          .join(','),
      );
      return [200, `${['number,status,customer,lines,total,note', ...lines].join('\n')}\n`, 'text/csv'];
    },
  ],
];
