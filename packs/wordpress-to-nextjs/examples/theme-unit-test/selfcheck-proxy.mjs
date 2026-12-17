// SELF-CHECK BRANCH ONLY: forwards 127.0.0.1:<listen> to the original at 127.0.0.1:<target>, Host header unchanged from the
// original's own address, so `rwa prove api` can ask the same original on two base URLs. Usage: node selfcheck-proxy.mjs <listen> <target>
import http from 'node:http';
const [listen, target] = process.argv.slice(2).map(Number);
http
  .createServer((req, res) => {
    const p = http.request(
      { host: '127.0.0.1', port: target, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${target}` } },
      (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      },
    );
    p.on('error', () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(p);
  })
  .listen(listen, '127.0.0.1');
