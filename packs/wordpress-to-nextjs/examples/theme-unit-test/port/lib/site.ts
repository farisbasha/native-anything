// Indexes over the export: what each kind of WordPress address lists, in the order WordPress lists it.
import { type Attachment, type Author, type Comment, type Post, site, type Term } from './content';

export const PER_PAGE = () => Number(site().site.options.posts_per_page ?? 10);

let idx:
  | {
      byPath: Map<string, Post>;
      byId: Map<number, Post>;
      posts: Post[];
      pages: Post[];
      terms: Map<string, Term>;
      termsById: Map<number, Term>;
      authors: Map<string, Author>;
      authorsById: Map<number, Author>;
      attachments: Map<number, Attachment>;
      comments: Map<number, Comment[]>;
    }
  | undefined;

/** Newest first; equal dates: higher id first (WordPress orders by post_date DESC only; MySQL then returns the higher id first). */
const byDateDesc = (a: Post, b: Post) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);

export function index() {
  if (idx) return idx;
  const s = site();
  const published = s.posts.filter((p) => p.status === 'publish' && p.path);
  idx = {
    byPath: new Map(published.map((p) => [p.path as string, p])),
    byId: new Map(s.posts.map((p) => [p.id, p])),
    posts: published.filter((p) => p.type === 'post').sort(byDateDesc),
    pages: published.filter((p) => p.type === 'page'),
    terms: new Map(s.terms.map((t) => [`${t.taxonomy}:${t.slug}`, t])),
    termsById: new Map(s.terms.map((t) => [t.id, t])),
    authors: new Map(s.authors.map((a) => [a.nicename, a])),
    authorsById: new Map(s.authors.map((a) => [a.id, a])),
    attachments: new Map(s.attachments.map((a) => [a.id, a])),
    comments: new Map(),
  };
  for (const c of s.comments) {
    const l = idx.comments.get(c.post) ?? [];
    l.push(c);
    idx.comments.set(c.post, l);
  }
  return idx;
}

/** Terms of a taxonomy and their descendants: a category archive lists the posts of its child categories too. */
export function termAndChildren(t: Term): Set<number> {
  const out = new Set([t.id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const x of site().terms)
      if (x.taxonomy === t.taxonomy && out.has(x.parent) && !out.has(x.id)) {
        out.add(x.id);
        grew = true;
      }
  }
  return out;
}

export function postsOfTerm(t: Term): Post[] {
  const ids = termAndChildren(t);
  return index().posts.filter((p) =>
    t.taxonomy === 'category'
      ? p.categories.some((c) => ids.has(c))
      : t.taxonomy === 'post_tag'
        ? p.tags.some((c) => ids.has(c))
        : `post-format-${p.format}` === t.slug,
  );
}

export const postsOfAuthor = (a: Author) => index().posts.filter((p) => p.author === a.id);

export const postsOfDate = (y: string, m?: string, d?: string) =>
  index().posts.filter((p) => p.date.startsWith([y, m, d].filter(Boolean).join('-')));

/** One page of a listing: WordPress's `paged`, 1-based. Undefined when the page does not exist (404). */
export function pageOf<T>(list: T[], paged: number, per = PER_PAGE()): { items: T[]; total: number } | undefined {
  const total = Math.max(1, Math.ceil(list.length / per));
  if (paged < 1 || (paged > total && !(paged === 1 && list.length === 0))) return undefined;
  return { items: list.slice((paged - 1) * per, paged * per), total };
}
