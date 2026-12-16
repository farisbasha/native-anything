// "Notes" service migrated to Express 5 (see ../before/server.js for the Express 4 original and the comments here
// for each change). In-memory store, so a restart is a clean reset.
const express = require('express');

const app = express();
app.use(express.json());
// Express 5 changed two defaults to 'simple' (querystring) parsing. Pin the Express 4 behaviour the clients rely on.
app.set('query parser', 'extended');
app.use(express.urlencoded({ extended: true }));

const notes = new Map();
let seq = 0;
const view = (n) => ({ id: n.id, title: n.title, body: n.body, tags: n.tags, archived: n.archived });

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// ?tag=x and ?filter[tag]=x (nested query keys need the extended query parser)
app.get('/notes', (req, res) => {
  let list = [...notes.values()];
  const tag = req.query.tag || (req.query.filter && req.query.filter.tag);
  if (tag) list = list.filter((n) => n.tags.includes(tag));
  res.json({ notes: list.map(view), count: list.length });
});

// No body at all: Express 5 leaves req.body undefined (Express 4 gave {}), so default it to keep the 422
app.post('/notes', (req, res) => {
  const { title, body, tags } = req.body ?? {};
  if (!title) return res.status(422).json({ error: 'title is required' });
  const id = String(++seq);
  const note = { id, title, body: body || '', tags: Array.isArray(tags) ? tags : tags ? [tags] : [], archived: false };
  notes.set(id, note);
  res.status(201).json(view(note));
});

app.get('/notes/:id', (req, res) => {
  const n = notes.get(req.params.id);
  if (!n) return res.status(404).json({ error: 'not found' });
  res.json(view(n));
});

// req.param(name) is gone in 5: use req.params
app.get('/notes/:id/summary', (req, res) => {
  const n = notes.get(req.params.id);
  if (!n) return res.status(404).json({ error: 'not found' });
  res.json({ id: n.id, title: n.title, length: n.body.length });
});

// res.send(status, body) is gone in 5: set the status, then send
app.post('/notes/:id/archive', (req, res) => {
  const n = notes.get(req.params.id);
  if (!n) return res.status(404).json({ error: 'not found' });
  n.archived = true;
  res.status(202).send({ id: n.id, archived: true });
});

app.delete('/notes/:id', (req, res) => {
  const id = req.params.id;
  if (!notes.delete(id)) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: 'internal error' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log(`notes listening on ${port} (express ${require('express/package.json').version})`));
