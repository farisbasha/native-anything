// "Notes" service, written for Express 4. Small on purpose: every route here is one that behaves differently
// (or not at all) after a bare `npm install express@5`. In-memory store, so a restart is a clean reset.
const express = require('express');

const app = express();
app.use(express.json());
app.use(express.urlencoded()); // Express 4 default: extended (qs) parsing, so `tags[]=a&tags[]=b` is an array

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

// No body at all: Express 4 + express.json() leaves req.body = {}, so validation answers 422
app.post('/notes', (req, res) => {
  const { title, body, tags } = req.body;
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

// req.param(name) is deprecated in 4 and gone in 5
app.get('/notes/:id/summary', (req, res) => {
  const n = notes.get(req.param('id'));
  if (!n) return res.status(404).json({ error: 'not found' });
  res.json({ id: n.id, title: n.title, length: n.body.length });
});

// res.send(status, body) is deprecated in 4 and gone in 5
app.post('/notes/:id/archive', (req, res) => {
  const n = notes.get(req.params.id);
  if (!n) return res.status(404).json({ error: 'not found' });
  n.archived = true;
  res.send(202, { id: n.id, archived: true });
});

app.delete('/notes/:id', (req, res) => {
  const id = req.param('id');
  if (!notes.delete(id)) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: 'internal error' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log(`notes listening on ${port} (express ${require('express/package.json').version})`));
