const jwt = require('jsonwebtoken');
module.exports = (q, r, next) => {
  const h = q.headers.authorization || '';
  try {
    q.user = jwt.verify(h.replace('Bearer ', ''), process.env.JWT_SECRET);
    next();
  } catch {
    r.status(401).end();
  }
};
