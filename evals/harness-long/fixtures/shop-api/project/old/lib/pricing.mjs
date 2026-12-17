import { findCart } from './carts.mjs';
import { cents, fixed } from './money.mjs';

const VAT = { DE: 0.19, FR: 0.2, CH: 0.081, IN: 0.18 };
const COUPONS = { TEN: { percent: 10 }, FIVER: { off: 5 }, HALF: { percent: 50, min: 60 } };

// subtotal, then the coupon, then shipping (free from 50 after the coupon), then tax on goods and shipping
export function price(cart, { coupon, country } = {}) {
  const subtotal = cart.lines.reduce((s, l) => s + l.price * l.qty, 0);
  const c = COUPONS[(coupon ?? '').toUpperCase()];
  let discount = 0;
  if (c && subtotal >= (c.min ?? 0)) discount = c.percent ? (subtotal * c.percent) / 100 : Math.min(c.off, subtotal);
  const goods = subtotal - discount;
  const shipping = goods >= 50 || !cart.lines.length ? 0 : 4.95;
  const rate = VAT[country] ?? 0;
  const tax = (goods + shipping) * rate;
  return {
    subtotal: cents(subtotal),
    discount: cents(-discount),
    shipping,
    taxRate: rate,
    tax: cents(tax),
    total: cents(goods + shipping + tax),
  };
}

export const routes = [
  [
    'GET',
    /^\/api\/carts\/c(\d+)\/price$/,
    ({ params, query }) => {
      const cart = findCart(params[0]);
      if (!cart) return [404, { error: 'no such cart' }];
      const coupon = query.get('coupon');
      if (coupon && !COUPONS[coupon.toUpperCase()]) return [422, { errors: { coupon: ['is not valid'] } }];
      const p = price(cart, { coupon, country: query.get('country') });
      return [200, { price: p, display: `${fixed(p.total)} EUR` }];
    },
  ],
];
