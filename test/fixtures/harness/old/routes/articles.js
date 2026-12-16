const router = require('express').Router();
router.get('/api/articles', (req, res) => res.json({ articles: [], articlesCount: 0 }));
router.get('/api/articles/:slug', (req, res) => res.json({ article: { slug: req.params.slug } }));
module.exports = router;
