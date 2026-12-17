// Unit "read": GET /api/notes, GET /api/notes/{id}.
import { store } from './store.mjs';

export const routes = [
  [
    'GET',
    /^\/api\/notes$/,
    ({ query }) => {
      const tag = query.get('tag');
      const list = store.notes.filter((n) => !tag || n.tags.includes(tag.toLowerCase()));
      return [200, { notes: list, count: list.length }];
    },
  ],
  [
    'GET',
    /^\/api\/notes\/(\d+)$/,
    ({ params }) => {
      const n = store.notes.find((x) => x.id === Number(params[0]));
      return n ? [200, { note: n }] : [404, { error: 'no such note' }];
    },
  ],
];
