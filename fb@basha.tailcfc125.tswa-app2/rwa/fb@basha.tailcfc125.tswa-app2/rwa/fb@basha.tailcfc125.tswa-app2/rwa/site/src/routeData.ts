import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

const BASE = (process.env.SITE_BASE ?? '/rewrite-anything').replace(/\/$/, '');
const SITE = process.env.SITE_URL ?? 'https://farisbasha.github.io';
const OG = new Set(['getting-started', 'app-mode', 'api-mode', 'trust', 'packs', 'guides']);

/** One social card per section; the home page and unknown sections use the default. */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const section = route.id.split('/')[0];
  const name = OG.has(section ?? '') ? section : 'default';
  const url = `${SITE}${BASE}/og/${name}.png`;
  route.head = route.head.filter((h) => !(h.tag === 'meta' && (h.attrs?.property === 'og:image' || h.attrs?.name === 'twitter:image')));
  route.head.push(
    { tag: 'meta', attrs: { property: 'og:image', content: url } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: url } },
  );
});
