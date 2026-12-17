// Every request passes here first (Next.js 16 "proxy", formerly middleware). It answers the old WordPress addresses: a 301 with
// WordPress's absolute Location where WordPress redirected, and a rewrite to the internal route that renders a feed, a sitemap,
// robots.txt, a search or a listing reached by a query string. Pages generated at build time are served untouched.
// GPL-2.0-or-later, see LICENSE.
import { type NextRequest, NextResponse } from 'next/server';

import { ORIGIN } from './lib/content';
import { resolve } from './lib/route';

export const config = {
  // the files of public/ (uploads, theme and core assets) and Next's own files are served as they are
  matcher: ['/((?!_next/|wp-content/|wp-includes/|favicon\\.ico).*)'],
  runtime: 'nodejs',
};

export function proxy(req: NextRequest) {
  // the raw request target: percent-encoding as the visitor sent it (WordPress compares slugs in lower-case encoding)
  const target = req.url.slice(req.nextUrl.origin.length);
  const [raw, ...rest] = target.split('?');
  const q = rest.join('?');
  const r = resolve(raw, q);
  if (r.kind === 'redirect') {
    const location = /^https?:/.test(r.location) ? r.location : ORIGIN + r.location;
    return new NextResponse(null, { status: 301, headers: { Location: location, 'Content-Type': 'text/html; charset=UTF-8' } });
  }
  // internal rewrites carry the address as the visitor sent it; the internal routes resolve it again
  const headers = new Headers(req.headers);
  headers.set('x-wp-target', target);
  const internal = (p: string) => NextResponse.rewrite(new URL(p, req.url), { request: { headers } });
  if (r.kind === 'feed' || r.kind === 'sitemap' || r.kind === 'robots') return internal('/__wp/serve/');
  // a 404, a search and an address with a query string are answered by the server
  if (r.kind === 'notfound' || q || (r.kind === 'list' && r.listing.kind === 'search')) return internal('/__wp/q/');
  // another spelling of a page generated at build time (WordPress looks pages up without case): serve the generated one
  const canonical = r.kind === 'single' ? `${r.post.path}${r.page > 1 ? `${r.page}/` : ''}` : `${r.base}${r.paged > 1 ? `page/${r.paged}/` : ''}`;
  if (canonical !== raw) return internal(canonical);
  return NextResponse.next();
}
