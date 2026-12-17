// Answers that are not HTML pages of 200: redirects (an empty body and WordPress's absolute Location), feeds, sitemaps,
// robots.txt, and the 404 page (the theme's 404.php rendered by the rwa-internal/q page, answered here with status 404: Next.js
// renders notFound() beside a dynamic root layout as its own error shell, PORT-LOG entry 6). GPL-2.0-or-later (a port of wp-includes/feed-*.php, the core sitemaps
// and the theme's 404.php), see LICENSE.
import { ORIGIN } from '../../../lib/content';
import { feedResponse, robotsResponse, sitemapResponse } from '../../../lib/feeds';
import { resolve } from '../../../lib/route';

export const dynamic = 'force-dynamic';

const HTML = 'text/html; charset=UTF-8';

export async function GET(req: Request) {
  const target = req.headers.get('x-wp-target') ?? '/';
  const [raw, ...q] = target.split('?');
  const r = resolve(raw, q.join('?'));
  if (r.kind === 'redirect') {
    const location = /^https?:/.test(r.location) ? r.location : ORIGIN + r.location;
    return new Response(null, { status: 301, headers: { Location: location, 'Content-Type': HTML } });
  }
  if (r.kind === 'feed') return feedResponse(r.feed, target);
  const sitemap = r.kind === 'sitemap' ? sitemapResponse(r.name) : undefined;
  if (sitemap) return sitemap;
  if (r.kind === 'robots') return robotsResponse();
  const page = await fetch(new URL('/rwa-internal/q/', req.url), { headers: { 'x-wp-target': target } });
  return new Response(await page.text(), { status: 404, headers: { 'Content-Type': HTML } });
}
