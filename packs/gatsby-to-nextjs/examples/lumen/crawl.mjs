#!/usr/bin/env node
// Lists every address of the built original that a visitor, a search engine or a feed reader can reach, by asking the served
// site itself (never by reading its files): starting at `/`, `/rss.xml`, `/sitemap-index.xml` and `/manifest.webmanifest`, it
// follows links (<a href>), the head links of page-facts.mjs (alternate, sitemap, icon, manifest, apple-touch-icon, canonical,
// prev, next), images (<img src|srcset>, <source srcset|data-srcset>, og:image and the other image metas), the <loc> of the
// sitemaps, the <link> and the HTML of each feed item, and the icons of the web manifest. Addresses on the site's own origin
// (SITE below) are read as paths. Scripts, styles and Gatsby's page-data are not followed: they are how Gatsby works, not
// addresses of the site, and the port has none of them.
// Then adds, for every page whose address ends in `/`, the same address without it (an old link without the slash), and two
// unknown addresses. Writes [{path, status, type}] sorted by path.
// Usage: node crawl.mjs <base-url> [urls.json]   No dependency. MIT.
import fs from 'node:fs';
import path from 'node:path';

const base = (process.argv[2] ?? 'http://127.0.0.1:18121').replace(/\/$/, '');
const out = process.argv[3] ?? path.join(import.meta.dirname, 'urls.json');
const SITE = 'https://lumen.alxshelepenok.com'; // `url` of content/config.json at the pin: the feed and the sitemap write it
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
const RELS = new Set(['canonical', 'prev', 'next', 'alternate', 'sitemap', 'icon', 'manifest', 'apple-touch-icon']);

function own(u, from) {
  u = decode(u.trim());
  if (!u || u.startsWith('#') || u.startsWith('data:') || u.startsWith('mailto:')) return null;
  if (u.startsWith(SITE)) u = u.slice(SITE.length) || '/';
  if (/^[a-z]+:|^\/\//i.test(u)) return null;
  const url = new URL(u, `http://site${from}`); // a relative address (the manifest's icons) is read from its document
  return url.pathname + url.search;
}
const srcset = (v) => v.split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean);
function attrs(tag) {
  const o = {};
  for (const m of tag.matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) o[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? '';
  return o;
}
function linksOfHtml(html) {
  const found = [];
  for (const m of html.replace(/<script\b[\s\S]*?<\/script>/gi, '').matchAll(/<(a|link|img|source|meta)\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const tag = m[1].toLowerCase();
    if (tag === 'a') found.push(a.href);
    if (tag === 'link' && (a.rel ?? '').toLowerCase().split(/\s+/).some((r) => RELS.has(r))) found.push(a.href);
    if (tag === 'img') found.push(a.src, ...srcset(a.srcset ?? ''));
    if (tag === 'source') found.push(...srcset(a.srcset ?? ''), ...srcset(a['data-srcset'] ?? ''));
    if (tag === 'meta' && /(^|:)image$/.test((a.name ?? a.property ?? '').toLowerCase())) found.push(a.content);
  }
  return found.filter(Boolean);
}
function linksOfXml(xml) {
  const found = [...xml.matchAll(/<(?:loc|link)>([^<]+)<\/(?:loc|link)>/g)].map((m) => m[1]);
  for (const m of xml.matchAll(/<content:encoded>([\s\S]*?)<\/content:encoded>/g)) found.push(...linksOfHtml(decode(m[1])));
  return found;
}

const seen = new Map();
const queue = ['/', '/rss.xml', '/sitemap-index.xml', '/manifest.webmanifest'];
while (queue.length) {
  const p = queue.shift();
  if (seen.has(p)) continue;
  const res = await fetch(base + p, { redirect: 'manual' });
  const type = res.headers.get('content-type') ?? '';
  seen.set(p, { path: p, status: res.status, type });
  if (res.status !== 200) continue;
  let next = [];
  if (type.startsWith('text/html')) next = linksOfHtml(await res.text());
  else if (type.includes('xml')) next = linksOfXml(await res.text());
  else if (type.includes('manifest')) next = (JSON.parse(await res.text()).icons ?? []).map((i) => i.src);
  for (const u of next.map((x) => own(x, p))) if (u && !seen.has(u)) queue.push(u);
}
for (const e of [...seen.values()])
  if (e.status === 200 && e.type.startsWith('text/html') && e.path.length > 1 && e.path.endsWith('/')) queue.push(e.path.slice(0, -1));
queue.push('/no-such-page/', '/posts/no-such-post');
for (const p of queue) {
  if (seen.has(p)) continue;
  const res = await fetch(base + p, { redirect: 'manual' });
  seen.set(p, { path: p, status: res.status, type: res.headers.get('content-type') ?? '' });
}
const list = [...seen.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
fs.writeFileSync(out, `${JSON.stringify(list, null, 1)}\n`);
const by = {};
for (const e of list) by[`${e.status} ${e.type}`] = (by[`${e.status} ${e.type}`] ?? 0) + 1;
console.log(`${out}: ${list.length} addresses`, by);
