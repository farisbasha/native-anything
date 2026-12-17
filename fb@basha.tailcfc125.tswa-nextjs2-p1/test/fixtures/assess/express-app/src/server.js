const app = require('express')();
app.get('/health', (req, res) => res.send('ok'));
app.post('/items', (req, res) => res.send('ok'));
const router = require('express').Router();
router.delete('/items/:id', (req, res) => res.send('ok'));
