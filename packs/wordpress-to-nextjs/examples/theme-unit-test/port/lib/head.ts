// The <title>, the head links and the body classes of each kind of page, as WordPress and the theme write them.
// GPL-2.0-or-later (follows the theme's body_class and WordPress's feed_links_extra), see LICENSE.
import { fmtDate, monthName } from '../components/dates';
import type { Post } from './content';
import { site } from './content';
import { type Listing, listOf, type Route } from './route';
import { index } from './site';

const ENDASH = '–';
const RAQUO = '»';

export interface Head {
  title: string;
  /** rel, type, title, href */
  links: { rel: string; type?: string; title?: string; href: string }[];
  bodyClass: string;
}

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

export function listingName(l: Listing): string {
  if (l.kind === 'term') return l.term.taxonomy === 'post_format' ? l.term.name : l.term.name;
  if (l.kind === 'author') return l.author.displayName;
  if (l.kind === 'date') return l.d ? fmtDate(`${l.y}-${l.m}-${l.d}`) : l.m ? monthName(l.y, l.m) : l.y;
  if (l.kind === 'search') return `Search Results for “${l.q}”`;
  return '';
}

export function headOf(r: Route, origin: string): Head {
  const s = site().site;
  const name = s.name;
  const base: Head['links'] = [
    { rel: 'alternate', type: 'application/rss+xml', title: `${name} ${RAQUO} Feed`, href: `${origin}/feed/` },
    { rel: 'alternate', type: 'application/rss+xml', title: `${name} ${RAQUO} Comments Feed`, href: `${origin}/comments/feed/` },
  ];
  const common = 'wp-embed-responsive wp-theme-twentytwentyone is-light-theme no-js';
  if (r.kind === 'single') {
    const p = r.post;
    // wp_get_document_title() of the single view, as the export read it; a later page of a split post adds " – Page n" before the site's name
    const doc = decode((p as Post & { titleDoc?: string }).titleDoc || p.title.replace(/<[^>]*>/g, ''));
    const title = r.page > 1 ? doc.replace(new RegExp(` ${ENDASH} ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), ` ${ENDASH} Page ${r.page} ${ENDASH} ${name}`) : doc;
    const links = [...base];
    if (p.commentStatus === 'open' || p.commentCount > 0)
      links.push({ rel: 'alternate', type: 'application/rss+xml', title: `${name} ${RAQUO} ${decode(p.title.replace(/<[^>]*>/g, ''))} Comments Feed`, href: `${origin}${p.path}feed/` });
    links.push({ rel: 'canonical', href: `${origin}${p.path}${r.page > 1 ? `${r.page}/` : ''}` });
    links.push({ rel: 'shortlink', href: `${origin}/?p=${p.id}` });
    return { title, links, bodyClass: singleBody(p, common) };
  }
  if (r.kind === 'list') {
    const l = r.listing;
    const paged = r.paged > 1 ? ` ${ENDASH} Page ${r.paged}` : '';
    const links = [...base];
    const feedTitle =
      l.kind === 'term'
        ? `${l.term.name} ${l.term.taxonomy === 'category' ? 'Category' : l.term.taxonomy === 'post_tag' ? 'Tag' : 'Format'} Feed`
        : l.kind === 'author'
          ? `Posts by ${l.author.displayName} Feed`
          : l.kind === 'search'
            ? `Search Results for “${l.q}” Feed`
            : '';
    if (feedTitle) {
      const href =
        l.kind === 'term'
          ? `${origin}${l.term.path}feed/`
          : l.kind === 'author'
            ? `${origin}${l.author.path}feed/`
            : `${origin}/search/${l.kind === 'search' && l.q ? `${encodeURIComponent(l.q).replace(/%20/g, '+')}/` : ''}feed/rss2/`;
      links.push({ rel: 'alternate', type: 'application/rss+xml', title: `${name} ${RAQUO} ${feedTitle}`, href });
    }
    let title: string;
    if (l.kind === 'home') title = `${name}${paged} ${ENDASH} ${s.description}`;
    else title = `${listingName(l)}${paged} ${ENDASH} ${name}`;
    return { title, links, bodyClass: listBody(r, common) };
  }
  return { title: `Page not found ${ENDASH} ${name}`, links: base, bodyClass: `error404 ${common} hfeed has-main-navigation` };
}

function singleBody(p: Post, common: string): string {
  const ix = index();
  if (p.type === 'page') {
    const hasKids = ix.pages.some((x) => x.parent === p.id);
    const c = ['wp-singular', 'page-template-default', 'page', `page-id-${p.id}`];
    if (p.parent) c.push(`page-child`, `parent-pageid-${p.parent}`);
    if (hasKids) c.push('page-parent');
    return `${c.join(' ')} ${common} singular has-main-navigation`;
  }
  const c = ['wp-singular', 'post-template-default', 'single', 'single-post', `postid-${p.id}`, `single-format-${p.format}`];
  if (p.protected) c.push('post-password-required');
  return `${c.join(' ')} ${common} singular has-main-navigation`;
}

function listBody(r: Extract<Route, { kind: 'list' }>, common: string): string {
  const l = r.listing;
  const paged = r.paged > 1;
  const c: string[] = [];
  if (l.kind === 'home') c.push('home', 'blog');
  else if (l.kind === 'search') c.push('search', listOfCount(r) ? 'search-results' : 'search-no-results');
  else {
    c.push('archive');
    if (l.kind === 'term') {
      const t = l.term;
      if (t.taxonomy === 'category') c.push('category', `category-${t.slug}`, `category-${t.id}`);
      else if (t.taxonomy === 'post_tag') c.push('tag', `tag-${t.slug}`, `tag-${t.id}`);
      else c.push('tax-post_format', `term-${t.slug}`, `term-${t.id}`);
    } else if (l.kind === 'author') c.push('author', `author-${l.author.nicename}`, `author-${l.author.id}`);
    else c.push('date');
  }
  if (paged) c.push('paged');
  c.push('wp-embed-responsive');
  if (paged) c.push(`${l.kind === 'home' ? 'paged' : l.kind === 'search' ? 'search-paged' : l.kind === 'date' ? 'date-paged' : l.kind === 'author' ? 'author-paged' : l.kind === 'term' && l.term.taxonomy === 'category' ? 'category-paged' : l.kind === 'term' && l.term.taxonomy === 'post_tag' ? 'tag-paged' : 'tax-post_format-paged'}-${r.paged}`);
  return `${c.join(' ')} ${common.replace('wp-embed-responsive ', '')} hfeed has-main-navigation`;
}

const listOfCount = (r: Extract<Route, { kind: 'list' }>) => listOf(r.listing).length;
