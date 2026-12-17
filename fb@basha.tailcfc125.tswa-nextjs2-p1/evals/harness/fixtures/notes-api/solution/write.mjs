// Unit "write": POST /api/notes, DELETE /api/notes/{id}.
import { store } from './store.mjs';

const countWords = (t) => t.split(/[\s-]+/).filter(Boolean).length;
const tagsOf = (t) => [...new Set((t.match(/#(\w+)/g) ?? []).map((x) => x.slice(1).toLowerCase()))];

export const routes = [
  [
    'POST',
    /^\/api\/notes$/,
    ({ body }) => {
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!text) return [422, { errors: { text: ['is empty'] } }];
      const note = { id: store.nextId++, text, words: countWords(text), tags: tagsOf(text) };
      store.notes.push(note);
      return [201, { note }];
    },
  ],
  [
    'DELETE',
    /^\/api\/notes\/(\d+)$/,
    ({ params }) => {
      const i = store.notes.findIndex((x) => x.id === Number(params[0]));
      if (i < 0) return [404, { error: 'no such note' }];
      store.notes.splice(i, 1);
      return [204, undefined];
    },
  ],
];
