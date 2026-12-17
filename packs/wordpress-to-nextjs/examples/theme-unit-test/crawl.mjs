#!/usr/bin/env node
// Lists every address a WordPress site answers for its content, by asking the running site: a crawl from the home page
// (links in <a> and <link>), the sitemaps, then the old-address variants WordPress redirects (?p=, ?page_id=, ?cat=, ...).
// Writes one entry per address: path, status, Location, Content-Type; and <out>.dropped.json, the same-site links with a query
// string that were not followed, counted by parameter names. Nothing is followed automatically: a redirect
// target is listed as an address of its own.
// Usage: node crawl.mjs <origin> <out.json> [--variants variants.json]
// Sends GET requests only. No dependency.
import fs from 'node:fs';

const [origin, outFile] = process.argv.slice(2);
if (!origin || !outFile) {
  console.error('usage: crawl.mjs <origin> <out.json>');
  process.exit(2);
}
const O = new URL(origin);
/** Paths that are not content: the WordPress application itself (admin, login, REST API, XML-RPC, theme and core files). */
const NOT_CONTENT = [
  /^\/wp-admin\b/,
  /^\/wp-login\.php/,
  /^\/wp-json\b/,
  /[?&]rest_route=/,
  /^\/xmlrpc\.php/,
  /^\/wp-includes\//,
  /^\/wp-content\/themes\//,
  /^\/wp-content\/plugins\//,
  /^\/wp-comments-post\.php/,
  /^\/wp-cron\.php/,
  /[?&]replytocom=/,
];
const seen = new Map();
const queue = ['/'];
const decode = (s) =>
  s
    .replace(/&#0*38;|&amp;/g, '&')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');

/** Same-site addresses with a query string found in a page: not followed, counted by their parameter names (written to the
 * `dropped` part of the output), so what the list leaves out is visible. */
const dropped = new Map();
/** A same-site address found in a page or a redirect. Addresses with a query string are not followed (the old-address variants
 * with ?p=, ?cat=, ?s= ... are listed on purpose instead); `keepQuery` is for a redirect target. */
function local(href, keepQuery = false) {
  try {
    const u = new URL(decode(href), O);
    if (u.origin !== O.origin) return undefined;
    u.hash = '';
    if (u.search && !keepQuery) {
      const k = [...u.searchParams.keys()].sort().join('&') || u.search;
      dropped.set(k, (dropped.get(k) ?? 0) + 1);
      return undefined;
    }
    return u.pathname + u.search;
  } catch {
    return undefined;
  }
}

async function visit(path) {
  const r = await fetch(O.origin + path, { redirect: 'manual' });
  const body = await r.text();
  const entry = {
    path,
    status: r.status,
    location: r.headers.get('location') ?? undefined,
    contentType: r.headers.get('content-type') ?? undefined,
  };
  seen.set(path, entry);
  if (entry.location) {
    const l = local(entry.location, true);
    if (l) queue.push(l);
  }
  const ct = entry.contentType ?? '';
  if (r.status !== 200) return;
  if (ct.includes('html')) {
    for (const m of body.matchAll(/<(?:a|link)\b[^>]*?\bhref=(["'])(.*?)\1/gi)) {
      const l = local(m[2]);
      if (l) queue.push(l);
    }
    // media a page loads: src and srcset of <img> and <source>, poster of <video>, src of <audio>/<video>
    for (const m of body.matchAll(/<(?:img|source|video|audio)\b[^>]*>/gi)) {
      for (const a of m[0].matchAll(/\b(src|poster|srcset)=(["'])(.*?)\2/gi)) {
        const urls = a[1].toLowerCase() === 'srcset' ? a[3].split(',').map((x) => x.trim().split(/\s+/)[0]) : [a[3]];
        for (const x of urls) {
          const l = x && local(x);
          if (l) queue.push(l);
        }
      }
    }
  }
  if (ct.includes('xml')) {
    for (const m of body.matchAll(/<(?:loc|link)>([^<]+)<\/(?:loc|link)>/g)) {
      const l = local(m[1]);
      if (l) queue.push(l);
    }
    for (const m of body.matchAll(/<(?:link|enclosure)\b[^>]*?\b(?:href|url)=(["'])(.*?)\1/g)) {
      const l = local(m[2]);
      if (l) queue.push(l);
    }
  }
}

const extra = process.argv.includes('--variants')
  ? JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--variants') + 1], 'utf8'))
  : [];
queue.push('/wp-sitemap.xml', '/robots.txt', ...extra);
while (queue.length) {
  const p = queue.shift();
  if (seen.has(p) || NOT_CONTENT.some((re) => re.test(p))) continue;
  await visit(p);
}
const list = [...seen.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
fs.writeFileSync(outFile, `${JSON.stringify(list, null, 1)}\n`);
const droppedList = [...dropped.entries()].sort().map(([params, links]) => ({ params, links }));
fs.writeFileSync(outFile.replace(/\.json$/, '') + '.dropped.json', `${JSON.stringify(droppedList, null, 1)}\n`);
console.log('query-string links not followed:', droppedList);
const by = {};
for (const e of list) by[e.status] = (by[e.status] ?? 0) + 1;
console.log(`${list.length} addresses`, by);
