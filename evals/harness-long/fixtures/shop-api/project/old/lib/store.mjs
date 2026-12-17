// The seed and the clock. The clock is the shop's own: it starts at a fixed time and moves 97 minutes on every write,
// so two runs of the same requests give the same timestamps.
const PRODUCTS = [
  ['tea-01', 'Assam Tea', 'drinks', 4.35, 120, ['tea', 'loose']],
  ['tea-02', 'élan Green Tea', 'drinks', 6.5, 40, ['tea']],
  ['cof-01', 'Coffee beans', 'drinks', 11.005, 8, ['coffee', 'beans']],
  ['mug-01', 'mug, blue', 'kitchen', 7.995, 15, []],
  ['mug-10', 'Mug, Zinc', 'kitchen', 12, 0, ['gift']],
  ['pan-01', 'Omelette pan', 'kitchen', 24.9, 5, ['steel']],
  ['bag-01', 'Ångström bag', 'travel', 59.95, 3, ['gift', 'bag']],
  ['bag-02', 'Zip bag', 'travel', 18.15, 22, ['bag']],
];

export const db = {};
let now = 0;

export function reset() {
  now = Date.parse('2026-03-01T21:10:00.000Z');
  db.products = PRODUCTS.map(([sku, name, category, price, stock, tags]) => ({ sku, name, category, price, stock, tags }));
  db.customers = [];
  db.carts = [];
  db.orders = [];
  db.idempotency = {};
  db.nextCustomer = 1;
  db.nextCart = 1;
  db.nextOrder = 1001;
}

export function tick() {
  now += 97 * 60 * 1000;
  return new Date(now);
}

reset();
