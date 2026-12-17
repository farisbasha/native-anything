import type { RequestInput } from '../../api/types.js';
import { Rng } from '../prng.js';

/**
 * Seeded hidden scenarios for the RealWorld (Conduit) API. The generator is public; what an agent cannot know before
 * scoring is the seed: names, titles (including unicode and punctuation that stress slug rules), tags, bodies, which
 * fields are edited, filter and paging values, the order of steps and which negative cases appear. The reference
 * service answers every request live, so no expected values are stored anywhere.
 */
const WORDS = [
  'amber',
  'harbor',
  'quartz',
  'meadow',
  'ripple',
  'copper',
  'lantern',
  'violet',
  'summit',
  'ember',
  'orchid',
  'falcon',
  'marble',
  'thistle',
  'canyon',
  'willow',
  'saffron',
  'glacier',
  'pepper',
  'cobalt',
];
const TITLE_BITS = [
  'Notes on',
  'Why I like',
  'A guide to',
  'Trouble with',
  'Ten tips for',
  'Café',
  'Über',
  'Rock & Roll',
  '100% sure about',
  'Is it "fine"?',
  "Don't panic about",
  'C++ and',
  'naïve',
  '日本語 and',
];
const TAGS = ['go', 'api', 'rust', 'test', 'sql', 'web', 'ai', 'ops', 'ui', 'perf', 'c++', 'café'];
const BODIES = [
  'Short body.',
  'Line one\nLine two\n\nLine four with <b>html</b> & "quotes".',
  'Unicode: café, naïve, 日本語, emoji 🙂',
  `${'long text '.repeat(120)}end`,
  '   leading and trailing spaces   ',
];

interface Ctx {
  rng: Rng;
  s: number;
  n: number;
  out: RequestInput[];
}
const idOf = (c: Ctx, name: string) => `h${c.s}-${String(++c.n).padStart(2, '0')}-${name}`;
const add = (c: Ctx, name: string, r: Omit<RequestInput, 'id'>) => c.out.push({ id: idOf(c, name), ...r });

function userName(rng: Rng): string {
  return `${rng.pick(WORDS)}${rng.pick(WORDS).slice(0, 3)}${rng.int(100, 9999)}`;
}

function scenario(rng: Rng, s: number): RequestInput[] {
  const c: Ctx = { rng, s, n: 0, out: [] };
  const a = userName(rng);
  const b = userName(rng);
  const pw = `pw-${rng.int(10000, 99999)}-x`;
  const auth = (v: string) => ({ Authorization: `Token {{${v}}}` });
  const ta = `ta${s}`;
  const tb = `tb${s}`;
  const reg = (name: string, who: string, tok: string) =>
    add(c, name, {
      method: 'POST',
      path: '/api/users',
      json: { user: { username: who, email: `${who}@example.test`, password: pw } },
      captures: [{ var: tok, from: 'body.user.token' }],
    });
  reg('register-a', a, ta);
  reg('register-b', b, tb);
  add(c, 'login-a', {
    method: 'POST',
    path: '/api/users/login',
    json: { user: { email: `${a}@example.test`, password: pw } },
    captures: [{ var: ta, from: 'body.user.token' }],
  });
  if (rng.chance(0.6))
    add(c, 'login-wrong-password', {
      method: 'POST',
      path: '/api/users/login',
      json: { user: { email: `${a}@example.test`, password: `${pw}!` } },
    });
  if (rng.chance(0.6))
    add(c, 'register-duplicate', {
      method: 'POST',
      path: '/api/users',
      json: {
        user: { username: rng.chance(0.5) ? a : userName(rng), email: `${a}@example.test`, password: pw },
      },
    });
  add(c, 'current-user', { method: 'GET', path: '/api/user', headers: auth(ta) });
  const upd: Record<string, unknown> = {};
  if (rng.chance(0.8)) upd.bio = rng.pick(BODIES).slice(0, 60);
  if (rng.chance(0.6)) upd.image = `https://img.example.test/${rng.int(1, 999)}.png`;
  if (rng.chance(0.3)) upd.email = `new-${a}@example.test`;
  if (Object.keys(upd).length === 0) upd.bio = 'bio';
  add(c, 'update-user', { method: 'PUT', path: '/api/user', headers: auth(ta), json: { user: upd } });
  add(c, 'profile-b-anon', { method: 'GET', path: `/api/profiles/${b}` });
  add(c, 'profile-missing', { method: 'GET', path: `/api/profiles/nobody${rng.int(100, 999)}` });
  add(c, 'follow-b', { method: 'POST', path: `/api/profiles/${b}/follow`, headers: auth(ta) });
  if (rng.chance(0.5))
    add(c, 'follow-b-again', { method: 'POST', path: `/api/profiles/${b}/follow`, headers: auth(ta) });
  add(c, 'profile-b-as-a', { method: 'GET', path: `/api/profiles/${b}`, headers: auth(ta) });
  // articles: b writes 2-4, a writes 1-2
  const titles = new Set<string>();
  const newTitle = () => {
    let t: string;
    do t = `${rng.pick(TITLE_BITS)} ${rng.pick(WORDS)} ${rng.int(1, 999)}`;
    while (titles.has(t));
    titles.add(t);
    return t;
  };
  const slugs: string[] = [];
  const mk = (who: string, tok: string, k: number) => {
    const tags = rng.sample(TAGS, rng.int(0, 3));
    const v = `art${s}_${slugs.length}`;
    slugs.push(v);
    add(c, `article-${k}`, {
      method: 'POST',
      path: '/api/articles',
      headers: auth(tok),
      json: {
        article: {
          title: newTitle(),
          description: `About ${who} ${rng.pick(WORDS)}`,
          body: rng.pick(BODIES),
          tagList: tags,
        },
      },
      captures: [{ var: v, from: 'body.article.slug' }],
    });
    return { v, tags };
  };
  const made: { v: string; tags: string[]; by: 'a' | 'b' }[] = [];
  for (let i = 0, n = rng.int(2, 4); i < n; i++) made.push({ ...mk(b, tb, i), by: 'b' });
  for (let i = 0, n = rng.int(1, 2); i < n; i++) made.push({ ...mk(a, ta, 10 + i), by: 'a' });
  add(c, 'article-unauth', {
    method: 'POST',
    path: '/api/articles',
    json: { article: { title: 'x', description: 'y', body: 'z' } },
  });
  if (rng.chance(0.7))
    add(c, 'article-missing-title', {
      method: 'POST',
      path: '/api/articles',
      headers: auth(ta),
      json: { article: { description: 'd', body: 'b' } },
    });
  // reads and filters
  add(c, 'list-default', { method: 'GET', path: '/api/articles' });
  add(c, 'list-limit-offset', {
    method: 'GET',
    path: `/api/articles?limit=${rng.int(1, 3)}&offset=${rng.int(0, 3)}`,
  });
  add(c, 'list-by-author', { method: 'GET', path: `/api/articles?author=${rng.chance(0.5) ? b : a}` });
  const tag = rng.pick(made.flatMap((m) => m.tags).concat(['go']));
  add(c, 'list-by-tag', { method: 'GET', path: `/api/articles?tag=${encodeURIComponent(tag)}` });
  add(c, 'list-by-favorited', { method: 'GET', path: `/api/articles?favorited=${rng.chance(0.5) ? a : b}` });
  add(c, 'list-as-a', { method: 'GET', path: '/api/articles', headers: auth(ta) });
  add(c, 'feed-a', { method: 'GET', path: `/api/articles/feed?limit=${rng.int(1, 5)}`, headers: auth(ta) });
  add(c, 'feed-unauth', { method: 'GET', path: '/api/articles/feed' });
  add(c, 'tags', { method: 'GET', path: '/api/tags' });
  const target = rng.pick(made);
  add(c, 'get-article', { method: 'GET', path: `/api/articles/{{${target.v}}}` });
  add(c, 'get-article-missing', {
    method: 'GET',
    path: `/api/articles/no-such-article-${rng.int(10, 9999)}`,
  });
  // favourites
  add(c, 'favorite', { method: 'POST', path: `/api/articles/{{${target.v}}}/favorite`, headers: auth(ta) });
  if (rng.chance(0.5))
    add(c, 'favorite-again', {
      method: 'POST',
      path: `/api/articles/{{${target.v}}}/favorite`,
      headers: auth(ta),
    });
  add(c, 'get-article-favorited', {
    method: 'GET',
    path: `/api/articles/{{${target.v}}}`,
    headers: auth(ta),
  });
  add(c, 'list-favorited-by-a', { method: 'GET', path: `/api/articles?favorited=${a}` });
  add(c, 'unfavorite', {
    method: 'DELETE',
    path: `/api/articles/{{${target.v}}}/favorite`,
    headers: auth(ta),
  });
  // comments
  const nc = rng.int(1, 3);
  for (let i = 0; i < nc; i++)
    add(c, `comment-${i}`, {
      method: 'POST',
      path: `/api/articles/{{${target.v}}}/comments`,
      headers: auth(rng.chance(0.5) ? ta : tb),
      json: { comment: { body: rng.pick(BODIES).slice(0, 120) } },
      captures: [{ var: `cm${s}_${i}`, from: 'body.comment.id' }],
    });
  add(c, 'comment-empty', {
    method: 'POST',
    path: `/api/articles/{{${target.v}}}/comments`,
    headers: auth(ta),
    json: { comment: { body: '' } },
  });
  add(c, 'comment-unauth', {
    method: 'POST',
    path: `/api/articles/{{${target.v}}}/comments`,
    json: { comment: { body: 'hi' } },
  });
  add(c, 'comments-list', { method: 'GET', path: `/api/articles/{{${target.v}}}/comments` });
  add(c, 'comments-list-as-b', {
    method: 'GET',
    path: `/api/articles/{{${target.v}}}/comments`,
    headers: auth(tb),
  });
  add(c, 'comment-delete', {
    method: 'DELETE',
    path: `/api/articles/{{${target.v}}}/comments/{{cm${s}_0}}`,
    headers: auth(ta),
  });
  add(c, 'comment-delete-again', {
    method: 'DELETE',
    path: `/api/articles/{{${target.v}}}/comments/{{cm${s}_0}}`,
    headers: auth(tb),
  });
  // updates and permissions
  const other = target.by === 'a' ? tb : ta;
  const owner = target.by === 'a' ? ta : tb;
  add(c, 'update-by-non-owner', {
    method: 'PUT',
    path: `/api/articles/{{${target.v}}}`,
    headers: auth(other),
    json: { article: { body: 'hijacked' } },
  });
  const up: Record<string, string> = {};
  if (rng.chance(0.6)) up.title = newTitle();
  if (rng.chance(0.6)) up.description = `edited ${rng.pick(WORDS)}`;
  if (rng.chance(0.6) || Object.keys(up).length === 0) up.body = rng.pick(BODIES);
  add(c, 'update-by-owner', {
    method: 'PUT',
    path: `/api/articles/{{${target.v}}}`,
    headers: auth(owner),
    json: { article: up },
    captures: [{ var: target.v, from: 'body.article.slug' }],
  });
  add(c, 'get-after-update', { method: 'GET', path: `/api/articles/{{${target.v}}}` });
  add(c, 'delete-by-non-owner', {
    method: 'DELETE',
    path: `/api/articles/{{${target.v}}}`,
    headers: auth(other),
  });
  add(c, 'unfollow-b', { method: 'DELETE', path: `/api/profiles/${b}/follow`, headers: auth(ta) });
  add(c, 'delete-by-owner', {
    method: 'DELETE',
    path: `/api/articles/{{${target.v}}}`,
    headers: auth(owner),
  });
  add(c, 'get-after-delete', { method: 'GET', path: `/api/articles/{{${target.v}}}` });
  add(c, 'list-after-delete', { method: 'GET', path: `/api/articles?limit=${rng.int(5, 20)}` });
  // protocol edge cases
  if (rng.chance(0.7))
    add(c, 'bad-token', {
      method: 'GET',
      path: '/api/user',
      headers: { Authorization: 'Token not.a.token' },
    });
  if (rng.chance(0.5))
    add(c, 'bearer-scheme', {
      method: 'GET',
      path: '/api/user',
      headers: { Authorization: `Bearer {{${ta}}}` },
    });
  if (rng.chance(0.5))
    add(c, 'malformed-json', { method: 'POST', path: '/api/users/login', body: '{"user": {', headers: {} });
  if (rng.chance(0.4)) add(c, 'wrong-method', { method: 'PATCH', path: '/api/user', headers: auth(ta) });
  return c.out;
}

/** `scenarios` independent users-and-articles stories, in a seed-determined order. */
export function realworldHoldout(seed: string, scenarios = 6): RequestInput[] {
  const rng = new Rng(`realworld:${seed}`);
  const out: RequestInput[] = [];
  for (let s = 1; s <= scenarios; s++)
    out.push(...scenario(new Rng(`realworld:${seed}:${s}:${rng.int(0, 1e9)}`), s));
  return out;
}
