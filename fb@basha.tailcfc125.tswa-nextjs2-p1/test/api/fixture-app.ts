import http from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A tiny in-memory "conduit-like" HTTP app used as OLD and NEW in unit tests. `variant: 'new'` is a
 * plausible rewrite with deliberate drifts. Listens on 127.0.0.1 only; no external network.
 */
export interface FixtureOptions {
  variant: 'old' | 'new';
  /** Fixed port (default: any free port). */
  port?: number;
  /** Extra drift switches for individual tests. */
  drift?: Partial<{
    /** wrong password on login returns 422 instead of 401 */
    loginStatus: boolean;
    /** PUT /api/user without password crashes with 500 */
    putCrash: boolean;
    /** anonymous GET /api/admin/users is allowed (opened door) */
    openDoor: boolean;
    /** a user who does not own an item may delete it */
    strangerDelete: boolean;
    /** leaks email in public profile */
    leakEmail: boolean;
    /** slug scheme differs */
    slug: boolean;
    /** adds a random field to the login response (nondeterminism) */
    noise: boolean;
  }>;
}

export interface FixtureApp {
  url: string;
  close: () => Promise<void>;
  /** Everything the app did on the side (for assertions). */
  users: { id: number; username: string; email: string; password: string; token: string }[];
  items: { id: number; slug: string; title: string; owner: number; deleted?: boolean }[];
  reset: () => void;
}

export async function startFixtureApp(o: FixtureOptions): Promise<FixtureApp> {
  const d = o.drift ?? {};
  const app = {
    users: [] as FixtureApp['users'],
    items: [] as FixtureApp['items'],
    n: 0,
  };
  const reset = () => {
    app.users.length = 0;
    app.items.length = 0;
    app.n = 0;
  };
  const rand = () => Math.random().toString(36).slice(2, 8);
  const json = (
    res: http.ServerResponse,
    status: number,
    body: unknown,
    headers: Record<string, string> = {},
  ) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
    });
    req.on('end', () => {
      try {
        handle(req, res, raw);
      } catch (e) {
        json(res, 500, { message: String(e) });
      }
    });
  });
  const handle = (req: http.IncomingMessage, res: http.ServerResponse, raw: string) => {
    {
      const url = new URL(req.url ?? '/', 'http://x');
      const p = url.pathname;
      // biome-ignore lint/suspicious/noExplicitAny: loosely typed request body of a test fixture
      let body: Record<string, any> = {};
      try {
        body = (raw ? JSON.parse(raw) : {}) ?? {};
      } catch {
        return json(res, 400, { errors: { body: ['bad json'] } });
      }
      const auth = (req.headers.authorization ?? '').replace(/^Token /, '');
      const me = app.users.find((u) => u.token === auth);
      if (p === '/__reset') {
        reset();
        return json(res, 200, { ok: true });
      }
      if (p === '/api/users' && req.method === 'POST') {
        const u = body.user;
        if (!u?.username || !u?.email)
          return json(res, 422, { errors: { body: ['username and email required'] } });
        const user = {
          id: ++app.n,
          username: u.username,
          email: u.email,
          password: u.password ?? '',
          token: `tok.${app.n}.${rand()}`,
        };
        app.users.push(user);
        return json(res, 201, {
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            token: user.token,
            createdAt: new Date().toISOString(),
          },
        });
      }
      if (p === '/api/users/login' && req.method === 'POST') {
        const u = app.users.find((x) => x.email === body.user?.email && x.password === body.user?.password);
        if (!u) return json(res, d.loginStatus ? 422 : 401, { errors: { credentials: ['invalid'] } });
        return json(res, 200, {
          user: { id: u.id, username: u.username, token: u.token, ...(d.noise ? { trace: rand() } : {}) },
        });
      }
      if (p === '/api/user' && req.method === 'PUT') {
        if (!me) return json(res, 401, { errors: { token: ['missing'] } });
        if (d.putCrash && body.user && !('password' in body.user))
          return json(res, 500, { message: 'data and salt arguments required' });
        Object.assign(me, body.user ?? {});
        return json(res, 200, { user: { id: me.id, username: me.username, email: me.email } });
      }
      if (p.startsWith('/api/profiles/') && req.method === 'GET') {
        const u = app.users.find((x) => x.username === decodeURIComponent(p.split('/')[3]));
        if (!u) return json(res, 404, { errors: { profile: ['not found'] } });
        return json(res, 200, {
          profile: { username: u.username, ...(d.leakEmail ? { email: u.email } : {}) },
        });
      }
      if (p === '/api/items' && req.method === 'POST') {
        if (!me) return json(res, 401, { errors: { token: ['missing'] } });
        const title = body.item?.title;
        if (!title) return json(res, 422, { errors: { title: ["can't be blank"] } });
        const slug = `${String(title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}${d.slug ? `-${app.n}` : ''}`;
        const item = { id: ++app.n, slug, title, owner: me.id };
        app.items.push(item);
        return json(res, 201, {
          item: { id: item.id, slug, title, author: me.username, createdAt: new Date().toISOString() },
        });
      }
      if (p === '/api/items' && req.method === 'GET') {
        const limit = Number(url.searchParams.get('limit') ?? 20);
        const live = app.items
          .filter((i) => !i.deleted)
          .slice(0, Number.isNaN(limit) ? 20 : Math.max(limit, 0));
        return json(res, 200, {
          items: live.map((i) => ({ id: i.id, slug: i.slug, title: i.title })),
          itemsCount: live.length,
        });
      }
      const m = /^\/api\/items\/([^/]+)$/.exec(p);
      if (m) {
        const slug = decodeURIComponent(m[1]);
        const item = app.items.find((i) => i.slug === slug && !i.deleted);
        if (req.method === 'GET')
          return item
            ? json(res, 200, { item: { id: item.id, slug, title: item.title } })
            : json(res, 404, { errors: { item: ['not found'] } });
        if (req.method === 'DELETE') {
          if (!me) return json(res, 401, { errors: { token: ['missing'] } });
          if (!item) return json(res, 404, { errors: { item: ['not found'] } });
          if (item.owner !== me.id && !d.strangerDelete)
            return json(res, 403, { errors: { item: ['forbidden'] } });
          item.deleted = true;
          if (o.variant === 'old') app.items.splice(app.items.indexOf(item), 1);
          return res.writeHead(204).end();
        }
      }
      if (p === '/api/admin/users' && req.method === 'GET') {
        if (!me && !d.openDoor) return json(res, 401, { errors: { token: ['missing'] } });
        return json(res, 200, { users: app.users.map((u) => ({ username: u.username })) });
      }
      json(res, 404, { errors: { route: ['not found'] } });
    }
  };
  await new Promise<void>((r) => server.listen(o.port ?? 0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return Object.assign(app, {
    url,
    reset,
    close: () => new Promise<void>((r) => server.close(() => r())),
  }) as unknown as FixtureApp;
}
