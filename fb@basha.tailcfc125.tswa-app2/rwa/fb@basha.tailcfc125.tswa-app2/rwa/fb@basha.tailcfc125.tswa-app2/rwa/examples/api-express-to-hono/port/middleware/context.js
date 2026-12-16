const querystring = require("node:querystring");

// The Express handlers read req.loggedUser, req.query, req.params, req.body and req.method.
// Hono keeps all of that behind the context; this view gives the controllers the same four reads.
const ctx = (c) => ({
  method: c.req.method,
  params: c.req.param(),
  // Express 5's default query parser is node's querystring ("simple"), not Hono's own
  query: querystring.parse(c.req.url.split("?")[1]?.split("#")[0] ?? ""),
  body: c.get("body"),
  loggedUser: c.get("loggedUser"),
  tokenEmail: c.get("tokenEmail"),
});

module.exports = { ctx };
