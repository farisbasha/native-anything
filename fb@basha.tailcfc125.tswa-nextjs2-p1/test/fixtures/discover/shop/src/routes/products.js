const router = require('express').Router();
const auth = require('../auth');
router.get('/', (_q, r) => r.json([]));
router.get('/:id', (q, r) => r.json({ id: q.params.id }));
router.post('/', auth, (q, r) => r.status(201).json(q.body));
module.exports = router;
