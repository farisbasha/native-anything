// Scripted baseline "echo-stub": a naive stand-in that has the shape of the spec but none of its behaviour.
// GET lists answer with the right empty envelope, POST/PUT answer 200 with the request body echoed, DELETE 204.
// No state, no auth, no validation. It shows what "looks plausible" earns.
const http = require('node:http');
const empty = (path) => {
  if (/^\/api\/tags/.test(path)) return { tags: [] };
  if (/\/comments$/.test(path)) return { comments: [] };
  if (/^\/api\/articles(\?|$|\/feed)/.test(path)) return { articles: [], articlesCount: 0 };
  return {};
};
http
  .createServer((req, res) => {
    const chunks = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => {
      const path = req.url || '/';
      const send = (code, body) => {
        res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
        res.end(body === undefined ? '' : JSON.stringify(body));
      };
      if (req.method === 'GET') return send(200, empty(path));
      if (req.method === 'DELETE') return send(204);
      let body = {};
      try {
        body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      } catch {}
      return send(req.method === 'POST' ? 201 : 200, body);
    });
  })
  .listen(Number(process.env.PORT || 3000), '0.0.0.0');
