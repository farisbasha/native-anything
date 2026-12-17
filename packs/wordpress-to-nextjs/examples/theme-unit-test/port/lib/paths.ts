// Every address generated at build time (a page of HTML without a query string), from the export.
import { index, pageOf, PER_PAGE, postsOfAuthor, postsOfDate, postsOfTerm } from './site';
import { site } from './content';

export function staticPaths(): string[] {
  const ix = index();
  const out = new Set<string>(['/']);
  const pages = (base: string, n: number) => {
    out.add(base);
    for (let i = 2; i <= Math.ceil(n / PER_PAGE()); i++) out.add(`${base}page/${i}/`);
  };
  pages('/', ix.posts.length);
  for (const p of [...ix.posts, ...ix.pages]) {
    out.add(p.path as string);
    for (let i = 2; i <= p.pages.length; i++) out.add(`${p.path}${i}/`);
  }
  for (const t of site().terms) if (t.taxonomy !== 'post_format' || postsOfTerm(t).length) pages(t.path, postsOfTerm(t).length);
  for (const a of site().authors) if (postsOfAuthor(a).length) pages(a.path, postsOfAuthor(a).length);
  for (const p of ix.posts) {
    const [y, m, d] = p.date.slice(0, 10).split('-');
    pages(`/${y}/`, postsOfDate(y).length);
    pages(`/${y}/${m}/`, postsOfDate(y, m).length);
    pages(`/${y}/${m}/${d}/`, postsOfDate(y, m, d).length);
  }
  void pageOf;
  return [...out];
}

/** URL segments of a path as Next.js passes them to a [[...slug]] route (decoded). */
export const segmentsOf = (p: string) => p.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
/** The path of decoded segments, with WordPress's lower-case percent-encoding. */
export const pathOf = (seg: string[] = []) =>
  `/${seg.map((s) => encodeURIComponent(s).replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase())).join('/')}${seg.length ? '/' : ''}`;
