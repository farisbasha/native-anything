import { Hono } from 'hono';
const app = new Hono();
app.get('/users', (c) => c.json([]));
serve({ fetch: app.fetch, port: 8787 });
