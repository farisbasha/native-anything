const router = require('express').Router();
router.post('/api/users', (req, res) => res.status(201).json({ user: req.body.user }));
module.exports = router;
