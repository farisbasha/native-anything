// Hand-written fixture for the discover tests (never run by them).
const express = require('express');
const products = require('./routes/products');
const app = express();
app.use(express.json());
app.get('/health', (_q, r) => r.json({ ok: true }));
app.post('/auth/login', (_q, r) => r.json({ token: 't' }));
app.use('/api/products', products);
app.listen(process.env.PORT || 3000);
