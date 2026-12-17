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
  const internal = (p: string) => NextResponse.rewrite(new URL(p, req.url));
  const enc = encodeURIComponent;
  if (r.kind === 'feed' || r.kind === 'sitemap' || r.kind === 'robots') return internal(`/__wp/serve/?u=${enc(target)}`);
  if (r.kind === 'notfound') return internal(`/__wp/404/?u=${enc(target)}`);
  // a listing or a page reached by a query string (search, ?paged=, ?post_format=, an author without posts) is rendered by the server
  if (q) return internal(`/__wp/q/?u=${enc(target)}`);
  return NextResponse.next();
}
