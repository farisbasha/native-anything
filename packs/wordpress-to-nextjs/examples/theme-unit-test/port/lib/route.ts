// What an address of the old WordPress site is, decided from the export alone: the same answers WordPress gave (urls.json of the
// proof), including its redirects. Used by proxy.ts (redirects, rewrites) and by the pages (what to render).
import type { Author, Post, Term } from './content';
import { site } from './content';
import { index, pageOf, postsOfAuthor, postsOfDate, postsOfTerm } from './site';

export type Listing =
  | { kind: 'home' }
  | { kind: 'term'; term: Term }
  | { kind: 'author'; author: Author }
  | { kind: 'date'; y: string; m?: string; d?: string }
  | { kind: 'search'; q: string };

export type Route =
  | { kind: 'redirect'; location: string }
  | { kind: 'single'; post: Post; page: number }
  | { kind: 'list'; listing: Listing; paged: number; base: string }
  | { kind: 'feed'; feed: Feed }
  | { kind: 'sitemap'; name: string }
  | { kind: 'robots' }
  | { kind: 'notfound' };

export type FeedFormat = 'rss2' | 'rss' | 'rdf' | 'atom';
export type Feed =
  | { of: 'posts'; listing: Listing; format: FeedFormat }
  | { of: 'comments'; post?: Post; format: FeedFormat };

const FEEDS = new Set(['rss2', 'rss', 'rdf', 'atom']);

/** Lower-case percent-encoding, as WordPress writes slugs: `%CE%B5` and `%ce%b5` are the same address. */
const lowerPct = (s: string) => s.replace(/%[0-9A-F]{2}/gi, (m) => m.toLowerCase());

/** The posts a listing shows, in WordPress's order. */
export function listOf(l: Listing, feed = false): Post[] {
  if (l.kind === 'home') return homeOrder();
  if (l.kind === 'term') return postsOfTerm(l.term);
  if (l.kind === 'author') return postsOfAuthor(l.author);
  if (l.kind === 'date') return postsOfDate(l.y, l.m, l.d);
  return searchPosts(l.q, feed);
}

/** The blog index in date order; pagination counts this list. */
export function homeOrder(): Post[] {
  return index().posts;
}

/**
 * What one page of the blog index shows. WordPress puts the sticky posts in front of page 1 only (page 1 then has more than
 * posts_per_page posts) and leaves them in their date position on the later pages (measured: 11 posts on /, the sticky post again
 * on /page/4/).
 */
export function homeItems(items: Post[], paged: number): Post[] {
  if (paged !== 1) return items;
  const sticky = index().posts.filter((p) => p.sticky);
  return [...sticky, ...items.filter((p) => !p.sticky)];
}

const STOPWORDS = new Set(
  'about,an,are,as,at,be,by,com,for,from,how,in,is,it,of,on,or,that,the,this,to,was,what,when,where,who,will,with,www'.split(','),
);
/** MySQL's utf8mb4_unicode_ci compares without case and without accents. */
const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * WordPress's search (WP_Query::parse_search, parse_search_order) over published posts and pages, for a visitor: the terms of the
 * query (quoted phrases kept, stopwords and single letters dropped) must each be in the stored title, excerpt or content;
 * password-protected posts are left out; ordered by relevance, then by date, newest first. A search feed has no relevance
 * order: by date only (measured: /search/lorem/feed/rss2/ lists the page "Lorem Ipsum" last).
 */
export function searchPosts(q: string, feed = false): Post[] {
  const s = q.replace(/[\r\n]/g, '');
  const byDate = (a: Post, b: Post) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);
  // an empty search has no search clause: every published post and page, by date (measured: 77 results for /?s=)
  if (s === '') return [...index().posts, ...index().pages].sort(byDate);
  const raw = s.match(/".*?("|$)|((?<=[\t ",+])|^)[^\t ",+]+/g) ?? [];
  let terms = raw
    .map((t) => (/^".+"$/.test(t) ? t.replace(/^["']+|["']+$/g, '') : t.replace(/^["' ]+|["' ]+$/g, '')))
    .filter((t) => t && !(t.length === 1 && /^[a-z-]$/i.test(t)) && !STOPWORDS.has(t.toLowerCase()));
  const count = raw.length || 1;
  if (!terms.length || terms.length > 9) terms = [s];
  const all = [...index().posts, ...index().pages].filter((p) => !p.search?.password);
  const f = (p: Post) => p.search ?? { title: p.titleRaw, excerpt: '', content: '', password: false };
  const has = (field: string, t: string) => fold(field).includes(fold(t));
  const hits = all.filter((p) => terms.every((t) => has(f(p).title, t) || has(f(p).excerpt, t) || has(f(p).content, t)));
  const rank = (p: Post): number => {
    const x = f(p);
    if (count > 1) {
      const neg = /(?:\s|^)-/.test(s);
      if (!neg && has(x.title, s)) return 1;
      if (terms.length < 7 && terms.every((t) => has(x.title, t))) return 2;
      if (terms.length < 7 && terms.length > 1 && terms.some((t) => has(x.title, t))) return 3;
      if (!neg && has(x.excerpt, s)) return 4;
      if (!neg && has(x.content, s)) return 5;
      return 6;
    }
    return has(x.title, terms[0]) ? 0 : 1;
  };
  return hits.sort((a, b) => (feed ? 0 : rank(a) - rank(b)) || byDate(a, b));
}

/** Resolves an address. `raw` is the path as requested (percent-encoding kept), `q` its query string without "?". */
export function resolve(raw: string, q = ''): Route {
  const s = site();
  const ix = index();
  const params = new URLSearchParams(q);
  const path = lowerPct(raw);
  const redirect = (location: string): Route => ({ kind: 'redirect', location });

  // ---- query variants of the root (WordPress's ?p=, ?cat=, ... resolve and redirect to the pretty address)
  if (path === '/' && q) {
    const id = Number(params.get('p') ?? params.get('page_id') ?? NaN);
    if (params.has('p') || params.has('page_id')) {
      const p = ix.byId.get(id);
      return p?.status === 'publish' && p.path ? redirect(p.path) : { kind: 'notfound' };
    }
    if (params.has('cat')) {
      const t = ix.termsById.get(Number(params.get('cat')));
      return t ? redirect(t.path) : { kind: 'notfound' };
    }
    if (params.has('tag')) {
      const t = ix.terms.get(`post_tag:${params.get('tag')}`);
      return t ? redirect(t.path) : { kind: 'notfound' };
    }
    if (params.has('author')) {
      const a = ix.authorsById.get(Number(params.get('author')));
      if (!a) return { kind: 'notfound' };
      // an author without posts keeps the query address (WordPress has nothing to canonicalise to)
      return a.posts > 0 ? redirect(a.path) : { kind: 'list', listing: { kind: 'author', author: a }, paged: 1, base: '/' };
    }
    if (params.has('attachment_id')) {
      const a = ix.attachments.get(Number(params.get('attachment_id')));
      return a ? redirect(a.url) : { kind: 'notfound' };
    }
    const m = params.get('m');
    if (m && /^\d{4}(\d{2}(\d{2})?)?$/.test(m))
      return redirect(`/${[m.slice(0, 4), m.slice(4, 6), m.slice(6, 8)].filter(Boolean).join('/')}/`);
    if (params.has('year'))
      return redirect(
        `/${[params.get('year'), params.get('monthnum')?.padStart(2, '0'), params.get('day')?.padStart(2, '0')].filter(Boolean).join('/')}/`,
      );
    if (params.has('feed')) {
      const f = params.get('feed') ?? '';
      if (f === 'comments-rss2') return { kind: 'feed', feed: { of: 'comments', format: 'rss2' } };
      return FEEDS.has(f) ? { kind: 'feed', feed: { of: 'posts', listing: { kind: 'home' }, format: f as FeedFormat } } : { kind: 'notfound' };
    }
    if (params.has('post_format')) {
      const t = ix.terms.get(`post_format:post-format-${params.get('post_format')}`);
      return t ? { kind: 'list', listing: { kind: 'term', term: t }, paged: 1, base: '/' } : { kind: 'notfound' };
    }
    const paged = Number(params.get('paged') ?? 1);
    if (params.has('s')) return listRoute({ kind: 'search', q: params.get('s') ?? '' }, paged, '/');
    if (params.has('paged')) return listRoute({ kind: 'home' }, paged, '/');
  }

  // ---- fixed addresses
  if (path === '/index.php') return redirect('/');
  if (path === '/sitemap.xml') return redirect('/wp-sitemap.xml');
  if (path === '/robots.txt') return { kind: 'robots' };
  const sm = /^\/wp-sitemap(?:-[a-z_]+(?:-[a-z_]+)?-\d+)?\.xml$/.exec(path);
  if (sm) return { kind: 'sitemap', name: path.slice(1) };

  // ---- an address without its trailing slash: 301 to the one with it, when that one exists (feeds answer without it)
  if (!path.endsWith('/')) {
    if (/\/feed$/.test(path)) return resolve(`${raw}/`, q);
    const withSlash = resolve(`${raw}/`, q);
    return withSlash.kind === 'notfound' ? withSlash : redirect(`${path}/`);
  }

  const seg = path.split('/').filter(Boolean);

  // /search/<q>/<format>/ is a search feed (WordPress's rule search/(.+)/(feed|rdf|rss|rss2|atom)/): /search/feed/rss2/ searches "feed"
  if (seg[0] === 'search' && seg.length === 3 && FEEDS.has(seg[2]))
    return { kind: 'feed', feed: { of: 'posts', listing: { kind: 'search', q: decodeURIComponent(seg[1]).replace(/\+/g, ' ') }, format: seg[2] as FeedFormat } };
  // ---- feeds: <listing>/feed/[format/]
  const fi = seg.lastIndexOf('feed');
  if (fi >= 0 && fi >= seg.length - 2) {
    const format = (seg[fi + 1] ?? 'rss2') as FeedFormat;
    if (!FEEDS.has(format)) return { kind: 'notfound' };
    const before = seg.slice(0, fi);
    if (before.length === 1 && before[0] === 'comments') return { kind: 'feed', feed: { of: 'comments', format } };
    if (before.length === 0) return { kind: 'feed', feed: { of: 'posts', listing: { kind: 'home' }, format } };
    const inner = resolve(`/${before.join('/')}/`);
    if (inner.kind === 'single') return { kind: 'feed', feed: { of: 'comments', post: inner.post, format } };
    if (inner.kind === 'list') return { kind: 'feed', feed: { of: 'posts', listing: inner.listing, format } };
    return { kind: 'notfound' };
  }

  // ---- pagination: <listing>/page/<n>/
  let paged = 1;
  let base = seg;
  if (seg.length >= 2 && seg[seg.length - 2] === 'page' && /^\d+$/.test(seg[seg.length - 1])) {
    paged = Number(seg[seg.length - 1]);
    base = seg.slice(0, -2);
  }
  const basePath = `/${base.join('/')}${base.length ? '/' : ''}`;

  if (base.length === 0) return listRoute({ kind: 'home' }, paged, '/');
  if (base[0] === 'search' && base.length === 2)
    return listRoute({ kind: 'search', q: decodeURIComponent(base[1]).replace(/\+/g, ' ') }, paged, basePath);
  if (base[0] === 'author' && base.length === 2) {
    const a = ix.authors.get(base[1]);
    return a ? listRoute({ kind: 'author', author: a }, paged, basePath) : { kind: 'notfound' };
  }
  const tax = { category: 'category', tag: 'post_tag', type: 'post_format' }[base[0]];
  if (tax && base.length >= 2) {
    const slug = base[base.length - 1];
    const t = ix.terms.get(`${tax}:${tax === 'post_format' ? `post-format-${slug}` : slug}`);
    if (!t || t.path !== basePath) return { kind: 'notfound' };
    return listRoute({ kind: 'term', term: t }, paged, basePath);
  }
  // dates and posts: /yyyy/[mm/[dd/[slug/[n|attachment]/]]]
  if (/^\d{4}$/.test(base[0])) {
    const [y, m, d, slug, extra] = base;
    if (slug) {
      const p = ix.byPath.get(`/${y}/${m}/${d}/${slug}/`);
      if (!p || paged !== 1) return { kind: 'notfound' };
      if (extra === undefined) return { kind: 'single', post: p, page: 1 };
      if (/^\d+$/.test(extra)) {
        const n = Number(extra);
        return n >= 1 && n <= p.pages.length ? { kind: 'single', post: p, page: n } : { kind: 'notfound' };
      }
      const att = s.attachments.find((a) => a.slug === extra && a.parent === p.id);
      return att ? redirect(att.url) : { kind: 'notfound' };
    }
    if (base.length > 3 || (m && !/^\d{2}$/.test(m)) || (d && !/^\d{2}$/.test(d))) return { kind: 'notfound' };
    return listRoute({ kind: 'date', y, m, d }, paged, basePath);
  }
  // pages by their full path; a wrong-case address of a page answers it as is (WordPress looks pages up without case)
  const page = ix.byPath.get(basePath) ?? ix.pages.find((p) => p.path?.toLowerCase() === basePath.toLowerCase());
  if (page && paged === 1) return { kind: 'single', post: page, page: 1 };
  // a paginated page: /<page>/<n>/
  if (base.length >= 2 && /^\d+$/.test(base[base.length - 1])) {
    const pp = ix.byPath.get(`/${base.slice(0, -1).join('/')}/`);
    const n = Number(base[base.length - 1]);
    if (pp && n >= 1 && n <= pp.pages.length) return { kind: 'single', post: pp, page: n };
  }
  // WordPress guesses a moved address by its last slug: a post or a page with that slug
  if (paged === 1) {
    const last = base[base.length - 1];
    const guess = ix.posts.find((p) => p.slug === last) ?? ix.pages.find((p) => p.slug === last);
    if (guess?.path) return redirect(guess.path);
  }
  return { kind: 'notfound' };
}

function listRoute(listing: Listing, paged: number, base: string): Route {
  const all = listOf(listing);
  // a date without posts does not exist (404); a term or an author without posts answers "Nothing here" with 200
  if (listing.kind === 'date' && all.length === 0) return { kind: 'notfound' };
  if (!pageOf(all, paged)) return { kind: 'notfound' };
  return { kind: 'list', listing, paged, base };
}

export { lowerPct };
