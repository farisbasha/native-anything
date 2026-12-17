// Scripted baseline "noop": answers 404 to everything. The floor of the table.
require('node:http')
  .createServer((req, res) => {
    req.resume();
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end('{"errors":{"body":["not implemented"]}}');
  })
  .listen(Number(process.env.PORT || 3000), '0.0.0.0');
