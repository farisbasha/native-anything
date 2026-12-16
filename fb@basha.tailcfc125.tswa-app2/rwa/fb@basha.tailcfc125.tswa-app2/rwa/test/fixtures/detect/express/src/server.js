const app = require('express')();
app.get('/api/health', (q, r) => r.json({}));
app.listen(process.env.PORT || 4001);
