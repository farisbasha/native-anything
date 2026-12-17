import fs from 'node:fs';
import path from 'node:path';
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

const BASE = (process.env.SITE_BASE ?? '/rewrite-anything').replace(/\/$/, '');
const SITE = process.env.SITE_URL ?? 'https://farisbasha.github.io';
const OG = new Set(['getting-started', 'app-mode', 'api-mode', 'trust', 'packs', 'guides', 'migrations', 'evidence']);
const PUBLIC = path.resolve(process.cwd(), 'public');

/** One social card per section, one per pack page (brand/posters/og); the home page and unknown sections use the default. */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const [section, page] = route.id.split('/');
  const packCard = section === 'migrations' && page && fs.existsSync(path.join(PUBLIC, 'og', 'packs', `${page}.png`));
  const name = packCard ? `packs/${page}` : OG.has(section ?? '') ? section : 'default';
  const url = `${SITE}${BASE}/og/${name}.png`;
  route.head = route.head.filter((h) => !(h.tag === 'meta' && (h.attrs?.property === 'og:image' || h.attrs?.name === 'twitter:image')));
  route.head.push(
    { tag: 'meta', attrs: { property: 'og:image', content: url } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: url } },
  );
});
