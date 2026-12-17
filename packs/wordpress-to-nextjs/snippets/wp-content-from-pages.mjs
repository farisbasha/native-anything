#!/usr/bin/env node
// Second step of the content export (after wp-export.php): replaces each published post's rendered content with what WordPress
// serves on the post's own page, read from the running site. Rendering the_content() inside one WP-CLI process differs from a real
// request in small ways (image loading attributes count per request, blocks read the request URI and the date globals, block
// instances are numbered per request, shortcode paragraphs), so the page itself is the reference. Also takes the page's layout
// rules (<style id="core-block-supports-inline-css">).
//
// The content is the inner HTML of the theme's content element, found by its markers: for Twenty Twenty-One
// `<div class="entry-content">` ... `</div><!-- .entry-content -->`. Another theme has other markers: pass them as arguments.
// The page links of a split post (wp_link_pages(), `<nav class="page-links"`) are removed: the new application writes them.
//
// Usage: node wp-content-from-pages.mjs <origin> <content.json> [start-marker] [end-marker]
// Sends GET requests only, to the site's own addresses. No dependency. MIT, part of rewrite-anything.
import fs from 'node:fs';

const [origin, file, start = '<div class="entry-content">', end = '</div><!-- .entry-content -->'] = process.argv.slice(2);
if (!origin || !file) {
  console.error('usage: wp-content-from-pages.mjs <origin> <content.json> [start-marker] [end-marker]');
  process.exit(2);
}
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const O = origin.replace(/\/$/, '');
const rel = (s) => s.replaceAll(O, '{{origin}}');
let changed = 0;
for (const p of data.posts) {
  if (p.status !== 'publish' || !p.path || p.protected) continue;
  for (let i = 0; i < p.pages.length; i++) {
    const url = O + p.path + (i ? `${i + 1}/` : '');
    const html = await (await fetch(url)).text();
    const a = html.indexOf(start);
    const b = html.indexOf(end, a);
    if (a < 0 || b < 0) throw new Error(`no content markers on ${url}`);
    let inner = html.slice(a + start.length, b);
    inner = inner.replace(/<nav class="page-links"[\s\S]*?<\/nav>\s*$/, '');
    p.pages[i] = rel(inner);
    if (i === 0) {
      const css = /<style id="core-block-supports-inline-css">\n?([\s\S]*?)\n?(?:\/\*# sourceURL[^*]*\*\/\n?)?<\/style>/.exec(html);
      p.blockCss = css ? css[1].trim() : '';
    }
    changed++;
  }
}
fs.writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
console.log(`content of ${changed} pages read from ${O}`);
