import { db, tick } from './store.mjs';

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

const initials = (s) =>
  s
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase();

function validate(b) {
  const errors = {};
  const name = b.name;
  if (typeof name !== 'string' || !name.trim()) errors.name = ['is required'];
  else if (name.length > 20) errors.name = ['is too long (20 characters at most)'];
  if (!/^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(b.email ?? '')) errors.email = ['is not an email address'];
  else if (db.customers.some((c) => c.email === b.email.toLowerCase())) errors.email = ['is taken'];
  if (b.age !== undefined && !(b.age >= 18)) errors.age = ['must be 18 or more'];
  return errors;
}

export const routes = [
  [
    'POST',
    /^\/api\/customers$/,
    ({ body }) => {
      const errors = validate(body);
      if (Object.keys(errors).length) return [422, { errors }];
      const c = {
        id: db.nextCustomer++,
        name: body.name.trim(),
        email: body.email.toLowerCase(),
        slug: slug(body.name),
        initials: initials(body.name.trim()),
        age: body.age,
        newsletter: !!body.newsletter,
        createdAt: tick(),
      };
      db.customers.push(c);
      return [201, { customer: c }];
    },
  ],
  [
    'GET',
    /^\/api\/customers$/,
    ({ query }) => {
      const list = [...db.customers].sort((a, b) => b.createdAt - a.createdAt);
      const after = Number(query.get('after'));
      return [200, { customers: after ? list.filter((c) => c.id < after) : list }];
    },
  ],
  [
    'GET',
    /^\/api\/customers\/(\w+)$/,
    ({ params }) => {
      const c = db.customers.find((x) => x.id === Number(params[0]) || x.slug === params[0]);
      return c ? [200, { customer: c }] : [404, { error: 'no such customer' }];
    },
  ],
  [
    'PATCH',
    /^\/api\/customers\/(\d+)$/,
    ({ params, body }) => {
      const c = db.customers.find((x) => x.id === Number(params[0]));
      if (!c) return [404, { error: 'no such customer' }];
      if (body.name) {
        c.name = body.name;
        c.initials = initials(body.name);
      }
      if ('newsletter' in body) c.newsletter = !!body.newsletter;
      c.updatedAt = tick();
      return [200, { customer: c }];
    },
  ],
];
