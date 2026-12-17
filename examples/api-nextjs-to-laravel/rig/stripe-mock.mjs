// A test double for the part of Stripe's API the application calls, answering as https://api.stripe.com on the rig's network
// (Docker network alias). Same data for both sides: two products, two monthly prices, as the original's seed script creates them.
// Usage: node stripe-mock.mjs <cert-dir>   (key.pem, cert.pem)
import fs from 'node:fs';
import https from 'node:https';

const dir = process.argv[2];
const product = (id, name, price) => ({ id, object: 'product', active: true, name, description: `${name} subscription plan`, default_price: price });
const price = (id, prod, amount) => ({
  id, object: 'price', active: true, currency: 'usd', unit_amount: amount, type: 'recurring',
  recurring: { interval: 'month', trial_period_days: 7 }, product: prod,
});
const products = [product('prod_base', 'Base', 'price_base'), product('prod_plus', 'Plus', 'price_plus')];
const prices = [price('price_base', products[0], 800), price('price_plus', products[1], 1200)];
const list = (url, data) => ({ object: 'list', url, has_more: false, data });

https
  .createServer({ key: fs.readFileSync(`${dir}/key.pem`), cert: fs.readFileSync(`${dir}/cert.pem`) }, (req, res) => {
    const u = new URL(req.url, 'https://api.stripe.com');
    res.setHeader('content-type', 'application/json');
    const send = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    if (req.method === 'GET' && u.pathname === '/v1/prices') return send(200, list('/v1/prices', prices));
    if (req.method === 'GET' && u.pathname === '/v1/products') return send(200, list('/v1/products', products));
    if (req.method === 'POST' && u.pathname === '/v1/checkout/sessions')
      return send(200, { id: 'cs_test_rwa', object: 'checkout.session', url: 'https://checkout.stripe.com/c/pay/cs_test_rwa' });
    return send(404, { error: { type: 'invalid_request_error', message: `No such resource: ${u.pathname}` } });
  })
  .listen(443);
