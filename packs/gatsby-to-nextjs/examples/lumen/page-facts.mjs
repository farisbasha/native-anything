#!/usr/bin/env node
// page-facts: a rewrite-anything response normaliser (command adapter, protocol rwa.adapter/0) for a static site moved off
// Gatsby. The API proof asks both sides every address the original answers; an HTML page of Gatsby and the same page of the
// new application never match byte for byte (scripts, inlined styles, class names, the order of attributes), so an HTML body is
// reduced to the facts a visitor, a search engine and a feed reader depend on, in document order:
//
//   title; meta description, image and every og: and twitter: meta; every <link> with rel canonical, prev, next, alternate,
//   sitemap, icon, manifest or apple-touch-icon (rel, type, sizes, title, href)
//   the text of the page as a reader meets it (block by block, whitespace collapsed, entities decoded)
//   every link (its text, href, target and rel), every image (src, alt, srcset, sizes) and every <source> of a <picture>
//   (type, srcset, data-srcset, sizes): the addresses of the resized images are part of what a site keeps
//
// Not kept, on purpose: scripts, styles, class names, ids, other data attributes, inline SVG drawings, <noscript> copies,
// comments, whitespace between blocks. What they change on screen is the web proof's job (pixels and structure).
// XML bodies (the feed, the sitemaps): kept whole except three things the original itself does not keep the same from one build
// of the same commit to the next (two builds of the pin, PREREG.md): <lastBuildDate> (the build's clock), <generator> (names the
// software), and the order of the <url> entries of a sitemap (sorted here). A media body becomes the SHA-256 and the length of
// its text as the runner decoded it. Any other body is returned unchanged.
// Adapted from packs/wordpress-to-nextjs/examples/theme-unit-test/page-facts.mjs. Reads JSON requests, one per line, on stdin;
// writes one JSON response per line on stdout. No dependency. MIT.
import { createHash } from 'node:crypto';
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'gatsby-page-facts';
const VERSION = '0.1.0';
const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®',
  trade: '™', times: '×', middot: '·', bull: '•', deg: '°', frac12: '½', frac14: '¼', frac34: '¾' };
export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}
const collapse = (s) => s.replace(/[\s ]+/g, ' ').trim();

function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    const k = m[1].toLowerCase();
    if (k in out) continue;
    out[k] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

// Elements that end a run of text (a reader sees a new block).
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'br', 'caption', 'dd', 'details', 'div', 'dl', 'dt', 'figcaption',
  'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section',
  'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul', 'option', 'button', 'label', 'select', 'textarea', 'legend',
  'fieldset', 'body', 'html']);
const SKIP = new Set(['script', 'style', 'template', 'noscript', 'svg', 'math', 'iframe', 'object', 'video', 'audio', 'canvas']);
const HEAD_RELS = new Set(['canonical', 'prev', 'next', 'alternate', 'sitemap', 'icon', 'manifest', 'apple-touch-icon']);

/** The facts of one HTML document, one per line. */
export function facts(html) {
  const lines = [];
  const src = html.replace(/<!--[\s\S]*?-->/g, '');
  const title = src.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  lines.push(`title: ${title ? collapse(decode(title[1])) : ''}`);
  const head = (src.match(/<head\b[\s\S]*?<\/head>/i) ?? [''])[0];
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const n = (a.name ?? a.property ?? '').toLowerCase();
    if (['robots', 'description', 'image'].includes(n) || n.startsWith('og:') || n.startsWith('twitter:'))
      lines.push(`meta ${n}: ${collapse(a.content ?? '')}`);
  }
  const links = [];
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const rels = (a.rel ?? '').toLowerCase().split(/\s+/).filter((r) => HEAD_RELS.has(r));
    for (const r of rels)
      links.push(`link ${r}${a.type ? ` ${a.type}` : ''}${a.sizes ? ` ${a.sizes}` : ''}${a.title ? ` "${collapse(a.title)}"` : ''}: ${a.href ?? ''}`);
  }
  lines.push(...links.sort());
  const body = (src.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) ?? [null, src])[1];
  let text = '';
  const flush = () => {
    const t = collapse(text);
    if (t) lines.push(`text: ${t}`);
    text = '';
  };
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|(<)/g;
  let skip = null;
  let anchor = null;
  for (const m of body.matchAll(re)) {
    if (m[4] !== undefined || m[5] !== undefined) {
      if (skip) continue;
      const t = decode(m[4] ?? '<');
      text += t;
      if (anchor) anchor.text += t;
      continue;
    }
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (skip) {
      if (closing && tag === skip) skip = null;
      continue;
    }
    if (SKIP.has(tag)) {
      if (tag === 'svg' && !closing) {
        const a = attrs(m[3]);
        if (a['aria-label'] || a.role === 'img') lines.push(`svg: ${collapse(a['aria-label'] ?? '')}`);
      }
      if (!closing && !/\/\s*$/.test(m[3])) skip = tag;
      continue;
    }
    if (BLOCK.has(tag)) flush();
    const a = closing ? {} : attrs(m[3]);
    if (tag === 'a') {
      if (closing) {
        if (anchor) lines.push(`link: ${collapse(anchor.text)} -> ${anchor.href}${anchor.extra}`);
        anchor = null;
      } else if (a.href !== undefined) {
        flush();
        const extra = `${a.target ? ` target=${a.target}` : ''}${a.rel ? ` rel="${collapse(a.rel)}"` : ''}`;
        anchor = { href: a.href, extra, text: a['aria-label'] ? `[${collapse(a['aria-label'])}] ` : '' };
      }
    } else if (tag === 'img' && !closing) {
      lines.push(`img: ${a.src ?? ''} alt="${collapse(a.alt ?? '')}"${a.srcset ? ` srcset="${collapse(a.srcset)}"` : ''}${a.sizes ? ` sizes="${collapse(a.sizes)}"` : ''}`);
      if (anchor) anchor.text += `[img ${collapse(a.alt ?? '')}]`;
    } else if (tag === 'source' && !closing) {
      lines.push(`source: ${a.type ?? ''}${a.srcset ? ` srcset="${collapse(a.srcset)}"` : ''}${a['data-srcset'] ? ` data-srcset="${collapse(a['data-srcset'])}"` : ''}${a.sizes ? ` sizes="${collapse(a.sizes)}"` : ''}`);
    } else if (tag === 'form' && !closing) {
      lines.push(`form: ${(a.method ?? 'get').toLowerCase()} ${a.action ?? ''}`);
    } else if ((tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') && !closing) {
      const type = (a.type ?? (tag === 'input' ? 'text' : tag)).toLowerCase();
      if (a.name || type === 'submit') lines.push(`field: ${tag} ${type} ${a.name ?? ''}${type === 'hidden' || type === 'submit' ? ` = ${a.value ?? ''}` : ''}`);
    } else if (tag === 'time' && !closing && a.datetime) {
      lines.push(`time: ${a.datetime}`);
    }
  }
  flush();
  return lines.join('\n');
}

export function xml(value) {
  const out = value.replace(/<(generator|lastBuildDate)\b[^>]*>[\s\S]*?<\/\1>/g, '');
  const set = out.match(/^([\s\S]*?<urlset\b[^>]*>)([\s\S]*)(<\/urlset>[\s\S]*)$/);
  if (!set) return out;
  const urls = set[2].match(/<url>[\s\S]*?<\/url>/g) ?? [];
  return `${set[1]}${[...urls].sort().join('')}${set[3]}`;
}

export function normaliseBody(value) {
  if (typeof value !== 'string') return value;
  const head = value.slice(0, 400).trimStart().toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return facts(value);
  if (head.startsWith('<?xml') || head.startsWith('<rss') || head.startsWith('<feed') || head.startsWith('<urlset') || head.startsWith('<sitemapindex'))
    return xml(value);
  // bytes that are not text: the runner decoded them with replacement characters
  if (/[\u0000\ufffd]/.test(value)) return `media: sha256 ${createHash('sha256').update(value).digest('hex')}, ${value.length} characters`;
  return value;
}

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL)) return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'normaliser', name: NAME, version: VERSION, capabilities: ['normalise'] });
    case 'normalise': {
      const items = req.params?.items;
      if (!Array.isArray(items)) return fail(req.id, 'invalid-input', 'params.items must be a list');
      return ok(req.id, { items: items.map((item) => ({ value: item.kind === 'text' ? normaliseBody(item.value) : item.value })) });
    }
    default:
      return fail(req.id, 'unsupported-op', `unknown operation "${req.op}"`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    if (!line.trim()) return;
    let req;
    try {
      req = JSON.parse(line);
    } catch {
      return void process.stdout.write(`${JSON.stringify(fail(0, 'invalid-request', 'not JSON'))}\n`);
    }
    if (!Number.isInteger(req.id) || typeof req.op !== 'string')
      return void process.stdout.write(`${JSON.stringify(fail(0, 'invalid-request', 'needs id and op'))}\n`);
    process.stdout.write(`${JSON.stringify(handle(req))}\n`);
  });
}
