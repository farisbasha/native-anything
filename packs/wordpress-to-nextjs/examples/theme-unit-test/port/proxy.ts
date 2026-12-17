// Every request passes here first (Next.js 16 "proxy", formerly middleware). It answers the old WordPress addresses: a 301 with
// WordPress's absolute Location where WordPress redirected, and a rewrite to the internal route that renders a feed, a sitemap,
// robots.txt, a search or a listing reached by a query string. Pages generated at build time are served untouched.
// GPL-2.0-or-later, see LICENSE.
import { type NextRequest, NextResponse } from 'next/server';

import { resolve } from './lib/route';

export const config = {
  // the files of public/ (uploads, theme and core assets) and Next's own files are served as they are
  matcher: ['/((?!_next/|rwa-internal/|wp-content/|wp-includes/|favicon\\.ico).*)'],
};

export function proxy(req: NextRequest) {
  // the raw request target: percent-encoding as the visitor sent it (WordPress compares slugs in lower-case encoding)
  const target = req.url.slice(new URL(req.url).origin.length);
  const [raw, ...rest] = target.split('?');
  const q = rest.join('?');
  const r = resolve(raw, q);
  // internal rewrites carry the address as the visitor sent it; the internal routes resolve it again
  const headers = new Headers(req.headers);
  headers.set('x-wp-target', target);
  const internal = (p: string) => {
    // Next serves a rewrite in-process only when its origin is the server's own (req.url's, "localhost" when the server was
    // started with -H 127.0.0.1); an origin taken from the Host header turns it into a proxied request (PORT-LOG entry 5)
    const u = new URL(p, new URL(req.url).origin);
    return NextResponse.rewrite(u, { request: { headers } });
  };
  // redirects, 404s, feeds, sitemaps and robots.txt are answered by a route handler
  if (r.kind !== 'single' && r.kind !== 'list') return internal('/rwa-internal/serve/');
  // a search, a query address, and an address with percent-encoding (Next stores the generated page under the decoded name and
  // does not find it from the encoded address, PORT-LOG entry 7) are rendered by the server
  if (q || raw.includes('%') || (r.kind === 'list' && r.listing.kind === 'search')) return internal('/rwa-internal/q/');
  // another spelling of a page generated at build time (WordPress looks pages up without case): serve the generated one
  const canonical = r.kind === 'single' ? `${r.post.path}${r.page > 1 ? `${r.page}/` : ''}` : `${r.base}${r.paged > 1 ? `page/${r.paged}/` : ''}`;
  if (canonical !== raw) return internal(canonical);
  return NextResponse.next();
}
