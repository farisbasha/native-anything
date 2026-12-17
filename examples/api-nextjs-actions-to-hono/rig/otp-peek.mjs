// Test helper, not part of either side. Answers GET /otp?side=old|new&email=.. with the newest sign-in code of that
// side's database, and GET /id?side=..&kind=transaction|file&email=..&name=.. with the id of a row by its natural key.
// Why: users and codes cannot be created or read over HTTP in cloud mode (the code goes out by e-mail), and a server
// action answer does not carry the id of what it created. Reads only.
import http from 'node:http';
import pg from 'pg';

const pools = {};
const pool = (side) => (pools[side] ??= new pg.Pool({ connectionString: `${process.env.PG_BASE}/${side}_db`, max: 2 }));
const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};
const Q = {
  otp: `select split_part(value, ':', 1) as otp from verification where identifier = 'sign-in-otp-' || $1 order by created_at desc limit 1`,
  transaction: `select t.id from transactions t join users u on u.id = t.user_id where u.email = $1 and t.name = $2 order by t.created_at desc limit 1`,
  file: `select f.id from files f join users u on u.id = f.user_id where u.email = $1 and f.filename = $2 order by f.created_at desc limit 1`,
};
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      const side = u.searchParams.get('side');
      const email = u.searchParams.get('email');
      if (!['old', 'new'].includes(side) || !email) return send(res, 400, { error: 'side and email are required' });
      if (u.pathname === '/otp') {
        const r = await pool(side).query(Q.otp, [email]);
        return send(res, 200, { otp: r.rows[0]?.otp ?? null });
      }
      if (u.pathname === '/id') {
        const kind = u.searchParams.get('kind');
        if (!Q[kind] || kind === 'otp') return send(res, 400, { error: 'kind' });
        const r = await pool(side).query(Q[kind], [email, u.searchParams.get('name')]);
        return send(res, 200, { id: r.rows[0]?.id ?? null });
      }
      send(res, 404, { error: 'not found' });
    } catch (e) {
      send(res, 500, { error: String(e) });
    }
  })
  .listen(8080, () => console.log('peek listening'));
