// Feeds (RSS 2, RSS 0.92, RDF, Atom; posts and comments), the core sitemaps and robots.txt, byte for byte as WordPress writes
// them: a port of wp-includes/feed-*.php and wp-includes/sitemaps/. The whitespace follows the PHP templates (PHP drops the one
// newline after "?>"). GPL-2.0-or-later, see LICENSE.
import { rfc822 } from '../components/dates';
import type { Comment, Post } from './content';
import { ORIGIN, site } from './content';
import { listingName } from './head';
import { type Feed, type FeedFormat, type Listing, listOf } from './route';
import { index } from './site';

const RSS_PER = () => Number(site().site.options.posts_per_rss ?? 10);
const xml = (type: string) => ({ 'Content-Type': `${type}; charset=UTF-8` });
const decl = '<?xml version="1.0" encoding="UTF-8"?>';
/** ent2ncr + esc_html of the_title_rss for a text WordPress already texturized. */
const titleRss = (html: string) => stripTags(html);
const stripTags = (s: string) => s.replace(/<[^>]*>/g, '');
const isoZ = (gmt: string) => `${gmt.replace(' ', 'T')}Z`;
const NAMED: Record<string, string> = { raquo: '&#187;', laquo: '&#171;', hellip: '&#8230;', nbsp: '&#160;', ndash: '&#8211;', mdash: '&#8212;', rsquo: '&#8217;', lsquo: '&#8216;', rdquo: '&#8221;', ldquo: '&#8220;' };
const ent2ncr = (s: string) => s.replace(/&([a-z]+);/g, (m, n) => NAMED[n] ?? m);
const author = (p: Post) => index().authorsById.get(p.author);
const comments = (p: Post) => index().comments.get(p.id) ?? [];
const hasComments = (p: Post) => comments(p).length > 0 || p.commentStatus === 'open';
const permalink = (p: Post) => ORIGIN + (p.path ?? '/');

/** get_wp_title_rss(): the site's name, or "<archive title> – <site name>" for an archive feed. */
function feedTitle(l: Listing): string {
  const name = site().site.name;
  if (l.kind === 'home') return name;
  const t = l.kind === 'search' ? `Search Results for &#8220;${l.q}&#8221;` : listingName(l);
  return `${ent2ncr(t)} &#8211; ${name}`;
}

/** get_feed_build_date(): the newest modification (posts) or comment date (comments) among what the feed lists. */
const newestPost = () => index().posts.map((p) => p.modifiedGmt).sort().reverse()[0] ?? '';
/** get_feed_build_date(): the newest of what the feed lists; nothing listed, the newest modification of any post. */
const buildDate = (dates: string[]) => dates.slice().sort().reverse()[0] ?? newestPost();
/** A comments feed: the newest of its comments and of its posts' modifications. */
const commentsBuildDate = (list: Comment[], post?: Post) =>
  [...list.map((c) => c.dateGmt), post ? post.modifiedGmt : newestPost()].sort().reverse()[0];

function postItemRss2(p: Post): string {
  const n = comments(p).length;
  const c = hasComments(p);
  const f = p.feed ?? { content: '', description: '', categories: '' };
  const enclosures = (p as Post & { enclosure?: string[] }).enclosure ?? [];
  const enc = enclosures
    .map((e) => e.split('\n'))
    .filter((x) => x.length >= 3)
    .map(([u, len, type]) => `<enclosure url="${u.trim()}" length="${len.trim()}" type="${type.trim().split(' ')[0]}" />\n`)
    .join('');
  return (
    '\t<item>\n' +
    `\t\t<title>${titleRss(p.title)}</title>\n` +
    `\t\t<link>${permalink(p)}</link>\n` +
    `\t\t${c ? `\t\t\t<comments>${permalink(p)}${n ? '#comments' : '#respond'}</comments>\n\t\t` : ''}\n` +
    `\t\t<dc:creator><![CDATA[${author(p)?.displayName ?? ''}]]></dc:creator>\n` +
    `\t\t<pubDate>${rfc822(p.dateGmt)}</pubDate>\n` +
    `\t\t${f.categories}` +
    `\t\t<guid isPermaLink="false">${p.guid}</guid>\n` +
    '\n' +
    `\t\t\t\t\t<description><![CDATA[${f.description}]]></description>\n` +
    `\t\t\t\t\t\t\t\t\t\t<content:encoded><![CDATA[${f.content}]]></content:encoded>\n` +
    '\t\t\t\t\t\n' +
    `\t\t${c ? `\t\t\t<wfw:commentRss>${permalink(p)}feed/</wfw:commentRss>\n\t\t\t<slash:comments>${n}</slash:comments>\n\t\t` : ''}\n` +
    `\t\t${enc}\n` +
    '\t\t\t</item>\n'
  );
}

function rss2(l: Listing, self: string, posts: Post[]): string {
  return (
    `${decl}<rss version="2.0"\n` +
    '\txmlns:content="http://purl.org/rss/1.0/modules/content/"\n' +
    '\txmlns:wfw="http://wellformedweb.org/CommentAPI/"\n' +
    '\txmlns:dc="http://purl.org/dc/elements/1.1/"\n' +
    '\txmlns:atom="http://www.w3.org/2005/Atom"\n' +
    '\txmlns:sy="http://purl.org/rss/1.0/modules/syndication/"\n' +
    '\txmlns:slash="http://purl.org/rss/1.0/modules/slash/"\n' +
    '\t>\n\n<channel>\n' +
    `\t<title>${feedTitle(l)}</title>\n` +
    `\t<atom:link href="${self}" rel="self" type="application/rss+xml" />\n` +
    `\t<link>${ORIGIN}</link>\n` +
    `\t<description>${site().site.description}</description>\n` +
    `\t<lastBuildDate>${rfc822(buildDate(posts.map((p) => p.modifiedGmt)))}</lastBuildDate>\n` +
    '\t<language>en-US</language>\n' +
    '\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n' +
    '\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n' +
    '\t<generator>https://nextjs.org/</generator>\n' +
    posts.map((p) => postItemRss2(p)).join('\t') +
    '\t</channel>\n</rss>\n'
  );
}

/** The comments a comments feed lists: approved comments, newest first (posts_per_rss of them). */
function feedComments(post?: Post): Comment[] {
  const all = post ? comments(post) : site().comments.filter((c) => index().byId.get(c.post)?.status === 'publish');
  return all
    .slice()
    .sort((a, b) => (a.dateGmt < b.dateGmt ? 1 : a.dateGmt > b.dateGmt ? -1 : b.id - a.id))
    .slice(0, RSS_PER());
}

const escHtml = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** In a feed WordPress puts "In reply to <parent>." in front of a reply (get_comment_text() for feeds). */
function replyPrefix(c: Comment): { html: string; raw: string } | undefined {
  if (!c.parent) return undefined;
  const parent = site().comments.find((x) => x.id === c.parent);
  const p = index().byId.get(c.post);
  if (!parent || !p) return undefined;
  const raw = `In reply to <a href="${permalink(p)}#comment-${parent.id}">${parent.author}</a>.`;
  return { raw, html: `<p>${raw}</p>\n` };
}
const authorRss = (c: Comment) => ent2ncr(c.author);

function commentItemRss2(c: Comment, singular: boolean): string {
  const p = index().byId.get(c.post) as Post;
  const title = singular ? `By: ${authorRss(c)}` : `Comment on ${titleRss(p.title)} by ${authorRss(c)}`;
  const reply = replyPrefix(c);
  const body = p.protected
    ? '\t\t\t<description>Protected Comments: Please enter your password to view comments.</description>\n' +
      `\t\t\t<content:encoded><![CDATA[${(p as Post & { passwordForm?: string }).passwordForm ?? ''}]]></content:encoded>\n`
    : `\t\t\t<description><![CDATA[${reply ? `${escHtml(reply.raw)}\n\n` : ''}${c.contentRss}]]></description>\n\t\t\t<content:encoded><![CDATA[${reply ? reply.html : ''}${c.content}]]></content:encoded>\n`;
  return (
    '\t<item>\n' +
    `\t\t<title>\n\t\t${title}\t\t</title>\n` +
    `\t\t<link>${permalink(p)}#comment-${c.id}</link>\n\n` +
    `\t\t<dc:creator><![CDATA[${authorRss(c)}]]></dc:creator>\n` +
    `\t\t<pubDate>${rfc822(c.dateGmt)}</pubDate>\n` +
    `\t\t<guid isPermaLink="false">${p.guid}#comment-${c.id}</guid>\n\n` +
    `\t\t${body}\t\t\n` +
    '\t\t\t</item>\n'
  );
}

function rss2Comments(self: string, post?: Post): string {
  const list = feedComments(post);
  const title = post ? `Comments on: ${titleRss(post.title)}` : `Comments for ${site().site.name}`;
  return (
    `${decl}<rss version="2.0"\n` +
    '\txmlns:content="http://purl.org/rss/1.0/modules/content/"\n' +
    '\txmlns:dc="http://purl.org/dc/elements/1.1/"\n' +
    '\txmlns:atom="http://www.w3.org/2005/Atom"\n' +
    '\txmlns:sy="http://purl.org/rss/1.0/modules/syndication/"\n' +
    '\t\n\t>\n<channel>\n' +
    `\t<title>\n\t${title}\t</title>\n` +
    `\t<atom:link href="${self}" rel="self" type="application/rss+xml" />\n` +
    `\t<link>${post && post.type === 'post' ? permalink(post) : ORIGIN}</link>\n` +
    `\t<description>${site().site.description}</description>\n` +
    `\t<lastBuildDate>${rfc822(commentsBuildDate(list, post))}</lastBuildDate>\n` +
    '\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n' +
    '\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n' +
    '\t<generator>https://nextjs.org/</generator>\n' +
    list.map((c) => commentItemRss2(c, !!post)).join('\t') +
    '\t</channel>\n</rss>\n'
  );
}

function atomCategories(p: Post): string {
  const ix = index();
  const names = [...p.categories, ...p.tags].map((id) => ix.termsById.get(id)?.name ?? '');
  return names.map((n) => `<category scheme="${ORIGIN}" term="${n}" />`).join('');
}

function atom(l: Listing, self: string, posts: Post[]): string {
  const entries = posts
    .map((p) => {
      const a = author(p);
      const n = comments(p).length;
      const c = hasComments(p);
      const f = p.feed ?? { content: '', description: '', categories: '' };
      return (
        '\t<entry>\n' +
        '\t\t<author>\n' +
        `\t\t\t<name>${a?.displayName ?? ''}</name>\n` +
        `\t\t\t${a?.url ? `\t\t\t\t<uri>${a.url}</uri>\n\t\t\t\t` : ''}\t\t</author>\n\n` +
        `\t\t<title type="html"><![CDATA[${titleRss(p.title)}]]></title>\n` +
        `\t\t<link rel="alternate" type="text/html" href="${permalink(p)}" />\n\n` +
        `\t\t<id>${p.guid}</id>\n` +
        `\t\t<updated>${isoZ(p.modifiedGmt)}</updated>\n` +
        `\t\t<published>${isoZ(p.dateGmt)}</published>\n` +
        `\t\t${atomCategories(p)}\n` +
        `\t\t<summary type="html"><![CDATA[${f.description}]]></summary>\n\n` +
        `\t\t\t\t\t<content type="html" xml:base="${permalink(p)}"><![CDATA[${f.content}]]></content>\n` +
        '\t\t\n' +
        '\t\t' +
        (c
          ? `\n\t\t\t<link rel="replies" type="text/html" href="${permalink(p)}#comments" thr:count="${n}" />\n` +
            `\t\t\t<link rel="replies" type="application/atom+xml" href="${permalink(p)}feed/atom/" thr:count="${n}" />\n` +
            `\t\t\t<thr:total>${n}</thr:total>\n\t\t`
          : '') +
        '\t</entry>\n'
      );
    })
    .join('\t');
  return (
    `${decl}<feed\n` +
    '\txmlns="http://www.w3.org/2005/Atom"\n' +
    '\txml:lang="en-US"\n' +
    '\txmlns:thr="http://purl.org/syndication/thread/1.0"\n' +
    '\t>\n' +
    `\t<title type="text">${feedTitle(l)}</title>\n` +
    `\t<subtitle type="text">${site().site.description}</subtitle>\n\n` +
    `\t<updated>${isoZ(buildDate(posts.map((p) => p.modifiedGmt)))}</updated>\n\n` +
    `\t<link rel="alternate" type="text/html" href="${ORIGIN}" />\n` +
    `\t<id>${ORIGIN}/feed/atom/</id>\n` +
    `\t<link rel="self" type="application/atom+xml" href="${self}" />\n\n` +
    '\t<generator uri="https://nextjs.org/">Next.js</generator>\n' +
    entries +
    '</feed>\n'
  );
}

function postsOf(l: Listing): Post[] {
  const all = listOf(l);
  return all.slice(0, RSS_PER());
}

export function feedResponse(f: Feed, target: string): Response {
  const self = ORIGIN + target.split('?')[0].replace(/^\/feed$/, '/feed/');
  const selfUrl = target.includes('?') ? `${ORIGIN}${target}` : self;
  const fmt: FeedFormat = f.format;
  if (f.of === 'comments') {
    if (fmt === 'atom') return new Response(atomComments(selfUrl, f.post), { headers: xml('application/atom+xml') });
    return new Response(rss2Comments(selfUrl, f.post), { headers: xml('application/rss+xml') });
  }
  const posts = postsOf(f.listing);
  if (fmt === 'atom') return new Response(atom(f.listing, selfUrl, posts), { headers: xml('application/atom+xml') });
  if (fmt === 'rdf') return new Response(rdf(f.listing, posts), { headers: xml('application/rdf+xml') });
  if (fmt === 'rss') return new Response(rss092(f.listing, posts), { headers: xml('application/rss+xml') });
  return new Response(rss2(f.listing, selfUrl, posts), { headers: xml('application/rss+xml') });
}

function atomComments(self: string, post?: Post): string {
  const list = feedComments(post);
  const title = post ? `Comments on: ${titleRss(post.title)}` : `Comments for ${site().site.name}`;
  const entries = list
    .map((c) => {
      const p = index().byId.get(c.post) as Post;
      const t = post ? `By: ${c.author}` : `Comment on ${titleRss(p.title)} by ${c.author}`;
      return (
        '\t<entry>\n' +
        `\t\t<title>${t}</title>\n` +
        `\t\t<link rel="alternate" href="${permalink(p)}#comment-${c.id}" type="text/html" />\n\n` +
        '\t\t<author>\n' +
        `\t\t\t<name>${c.author}</name>\n` +
        `\t\t\t${c.authorUrl ? `<uri>${c.authorUrl}</uri>` : ''}\n` +
        '\t\t</author>\n\n' +
        `\t\t<id>${p.guid}#comment-${c.id}</id>\n` +
        `\t\t<updated>${isoZ(c.dateGmt)}</updated>\n` +
        `\t\t<published>${isoZ(c.dateGmt)}</published>\n\n` +
        `\t\t\t\t<content type="html" xml:base="${permalink(p)}#comment-${c.id}"><![CDATA[${c.content}]]></content>\n` +
        '\t\t\t\t\n' +
        '\t\t\t\t</entry>\n'
      );
    })
    .join('\t');
  return (
    '<?xml version="1.0" encoding="UTF-8" ?><feed\n' +
    '\txmlns="http://www.w3.org/2005/Atom"\n' +
    '\txml:lang="en-US"\n' +
    '\txmlns:thr="http://purl.org/syndication/thread/1.0"\n' +
    '\t>\n' +
    `\t<title type="text">\n\t${title}\t</title>\n` +
    `\t<subtitle type="text">${site().site.description}</subtitle>\n\n` +
    `\t<updated>${isoZ(commentsBuildDate(list, post))}</updated>\n\n` +
    `\t<link rel="alternate" type="text/html" href="${post ? permalink(post) : ORIGIN}" />\n` +
    `\t<link rel="self" type="application/atom+xml" href="${self}" />\n` +
    `\t<id>${self}</id>\n` +
    '\t' +
    entries +
    '</feed>\n'
  );
}

function rdf(l: Listing, posts: Post[]): string {
  const ix = index();
  return (
    `${decl}<rdf:RDF\n` +
    '\txmlns="http://purl.org/rss/1.0/"\n' +
    '\txmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"\n' +
    '\txmlns:dc="http://purl.org/dc/elements/1.1/"\n' +
    '\txmlns:sy="http://purl.org/rss/1.0/modules/syndication/"\n' +
    '\txmlns:admin="http://webns.net/mvcb/"\n' +
    '\txmlns:content="http://purl.org/rss/1.0/modules/content/"\n' +
    '\t>\n' +
    `<channel rdf:about="${ORIGIN}">\n` +
    `\t<title>${feedTitle(l)}</title>\n` +
    `\t<link>${ORIGIN}</link>\n` +
    `\t<description>${site().site.description}</description>\n` +
    `\t<dc:date>${isoZ(buildDate(posts.map((p) => p.modifiedGmt)))}\t</dc:date>\n` +
    '\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n' +
    '\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n' +
    '\t<sy:updateBase>2000-01-01T12:00+00:00</sy:updateBase>\n' +
    `\t<admin:generatorAgent rdf:resource="https://wordpress.org/?v=${site().site.version}" />\n` +
    '\t<items>\n\t\t<rdf:Seq>\n' +
    posts.map((p) => `\t\t\t\t\t<rdf:li rdf:resource="${permalink(p)}"/>\n`).join('') +
    '\t\t\t\t</rdf:Seq>\n\t</items>\n</channel>\n' +
    posts
      .map((p) => {
        const f = p.feed ?? { content: '', description: '', categories: '' };
        const subjects = [...p.categories, ...p.tags].map((id) => `\t\t<dc:subject><![CDATA[${ix.termsById.get(id)?.name ?? ''}]]></dc:subject>\n`).join('');
        return (
          `<item rdf:about="${permalink(p)}">\n` +
          `\t<title>${titleRss(p.title)}</title>\n` +
          `\t<link>${permalink(p)}</link>\n` +
          `\t\t<dc:date>${isoZ(p.dateGmt)}</dc:date>\n` +
          `\t<dc:creator><![CDATA[${author(p)?.displayName ?? ''}]]></dc:creator>\n` +
          `\t${subjects}\n` +
          `\t\t<description><![CDATA[${f.description}]]></description>\n` +
          `\t\t<content:encoded><![CDATA[${f.content}]]></content:encoded>\n` +
          '\t\n</item>\n'
        );
      })
      .join('') +
    '</rdf:RDF>\n'
  );
}

function rss092(l: Listing, posts: Post[]): string {
  return (
    `${decl}<rss version="0.92">\n<channel>\n` +
    `\t<title>${feedTitle(l)}</title>\n` +
    `\t<link>${ORIGIN}</link>\n` +
    `\t<description>${site().site.description}</description>\n` +
    `\t<lastBuildDate>${rfc822(buildDate(posts.map((p) => p.modifiedGmt)))}</lastBuildDate>\n` +
    '\t<docs>http://backend.userland.com/rss092</docs>\n' +
    '\t<language>en-US</language>\n' +
    `\t<!-- generator="WordPress/${site().site.version}" -->\n\n` +
    posts
      .map((p) => `\t<item>\n\t\t<title>${titleRss(p.title)}</title>\n\t\t<description><![CDATA[${p.feed?.description ?? ''}]]></description>\n\t\t<link>${permalink(p)}</link>\n\t\t\t</item>\n`)
      .join('') +
    '</channel>\n</rss>\n'
  );
}

// ---- core sitemaps (wp-includes/sitemaps): an index of six sitemaps, then one per kind
const SM = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`;
const urlset = (urls: { loc: string; lastmod?: string }[]) =>
  SM(
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
      .map((u) => `<url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
      .join('')}</urlset>`,
  );

export function sitemapResponse(name: string): Response | undefined {
  const ix = index();
  const s = site();
  const ok = (body: string) => new Response(body, { headers: xml('application/xml') });
  const byId = <T extends { id: number }>(a: T, b: T) => a.id - b.id;
  const iso = (gmt: string) => `${gmt.replace(' ', 'T')}+00:00`;
  if (name === 'wp-sitemap.xml')
    return ok(
      SM(
        `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
          'posts-post-1',
          'posts-page-1',
          'taxonomies-category-1',
          'taxonomies-post_tag-1',
          'taxonomies-post_format-1',
          'users-1',
        ]
          .map((n) => `<sitemap><loc>${ORIGIN}/wp-sitemap-${n}.xml</loc></sitemap>`)
          .join('')}</sitemapindex>`,
      ),
    );
  const m = /^wp-sitemap-(posts|taxonomies|users)-?([a-z_]*)-(\d+)\.xml$/.exec(name);
  if (m && m[3] === '1') {
    if (m[1] === 'posts' && (m[2] === 'post' || m[2] === 'page')) {
      const list = (m[2] === 'post' ? ix.posts : ix.pages).slice().sort(byId);
      const urls = list.map((p) => ({ loc: permalink(p), lastmod: iso(p.modifiedGmt) }));
      return ok(urlset(m[2] === 'page' ? [{ loc: `${ORIGIN}/`, lastmod: iso(newestPost()) }, ...urls] : urls));
    }
    if (m[1] === 'taxonomies' && ['category', 'post_tag', 'post_format'].includes(m[2]))
      return ok(urlset(s.terms.filter((t) => t.taxonomy === m[2] && t.count > 0).sort(byId).map((t) => ({ loc: ORIGIN + t.path }))));
    if (m[1] === 'users')
      return ok(urlset(s.authors.filter((a) => a.posts > 0).sort(byId).map((a) => ({ loc: ORIGIN + a.path }))));
  }
  return undefined;
}

export function robotsResponse(): Response {
  return new Response(`User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: ${ORIGIN}/wp-sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
