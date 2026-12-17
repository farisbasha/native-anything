/**
 * A deliberately small port of the original's Markdown pipeline (Redcarpet + Rouge + html-pipeline filters + sanitize).
 *
 * Covered: paragraphs (blank-line separated, a single newline stays a newline (no <br>)), **strong**, *em*, ~~del~~, `inline code`,
 * [links](url), bare http(s) autolinks, @mentions, #12F floor links, fenced code blocks without a language,
 * the HTML escaping of & < >.
 *
 * Raw HTML: tags of the sanitizer's allow list without attributes pass through, other tags are removed and their text stays.
 *
 * NOT covered, and kept out of the proof corpus on purpose: headings, lists, tables, block quotes, images, attributes on raw HTML,
 * fenced blocks with a language (Rouge token spans), the CJK spacing rules of AutoCorrect, Twemoji, video embeds.
 */
import { config } from './config.js';

const LOGIN = 'A-Za-z0-9\\-_.';
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ALLOWED_TAGS = new Set(
  'p br img h1 h2 h3 h4 h5 h6 blockquote pre code b i del strong em table tr td tbody th strike u a ul ol li span hr sub sup'.split(' '),
);

function isExternal(link: string): boolean {
  const safe = link.split('?')[0];
  const m = /^[A-Za-z][A-Za-z0-9+.-]*:\/\/([^/:?#]*)/.exec(safe);
  return !!m && m[1] !== '' && m[1].toLowerCase() !== config.domain;
}

function autolink(url: string): string {
  // Fix Chinese near the URL: characters outside the URL set are cut from the link and kept after it
  const bad = /[^\w:@/\-~,$!.=?&#+|%]+/m.exec(url)?.[0] ?? '';
  const link = bad ? url.split(bad).join('') : url;
  return `<a href="${link}" rel="nofollow" target="_blank">${link}</a>${bad}`;
}

function inline(src: string): string {
  // 1. code spans are cut out first so nothing inside them is touched
  const codes: string[] = [];
  let t = src.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_m, _q: string, c: string) => {
    codes.push(`<code>${escapeHtml(c.trim())}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  // 2. links and autolinks become placeholders too
  const links: string[] = [];
  const keep = (html: string) => {
    links.push(html);
    return `\u0001${links.length - 1}\u0001`;
  };
  t = t.replace(/\[([^\]]*)\]\(([^)\s]*)(?:\s+"([^"]*)")?\)/g, (_m, text: string, url: string, title?: string) => {
    const content = inline(text);
    const ttl = title ?? '';
    return keep(isExternal(url) ? `<a href="${escapeHtml(url)}" rel="nofollow" target="_blank" title="${ttl}">${content}</a>` : `<a href="${escapeHtml(url)}" title="${ttl}">${content}</a>`);
  });
  t = t.replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, (_m, pre: string, url: string) => pre + keep(autolink(url)));
  // 2b. raw HTML: the sanitizer keeps allow-listed tags and removes the others (their text stays). Only tags without
  // attributes are kept here; an allow-listed tag with attributes is dropped too (see the limits above).
  t = t.replace(/<(\/?)([A-Za-z][A-Za-z0-9]*)(\s[^>]*)?>/g, (_m, close: string, name: string, attrs?: string) =>
    ALLOWED_TAGS.has(name.toLowerCase()) && !attrs ? keep(`<${close}${name.toLowerCase()}>`) : '',
  );
  // 3. escape, then emphasis
  t = escapeHtml(t).replace(/&quot;/g, '"');
  t = t.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  t = t.replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, '$1<em>$2</em>');
  // 4. back
  t = t.replace(/\u0001(\d+)\u0001/g, (_m, i: string) => links[Number(i)]);
  t = t.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codes[Number(i)]);
  return t;
}

function stripHeredoc(code: string): string {
  const lines = code.split('\n').filter((l) => l.trim() !== '');
  const indent = Math.min(...lines.map((l) => /^[ \t]*/.exec(l)![0].length), Infinity);
  return indent && indent !== Infinity ? code.replace(new RegExp(`^[ \\t]{0,${indent}}`, 'gm'), '') : code;
}

/** Homeland::Markdown.call */
export function markdown(text: string | null): string | null {
  if (text === null || text === undefined || text.trim() === '') return null; // the helper answers nil for a blank body
  // NormalizeMentionFilter: @login becomes @userN so the Markdown step cannot touch it
  const users: string[] = [];
  const prefix = `(^|[^${LOGIN}!#/$%&*@\uFF20])`;
  const norm = text.replace(new RegExp(`${prefix}@([${LOGIN}]{1,20})`, 'g'), (_m, pre: string, user: string) => {
    users.push(user);
    return `${pre}@user${users.length}`;
  });

  // Redcarpet (lax_spacing, fenced code, hard_wrap)
  const blocks: { code: boolean; text: string }[] = [];
  const lines = norm.replace(/\r\n?/g, '\n').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ code: false, text: para.join('\n') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const open = /^```\s*(\S*)\s*$/.exec(lines[i]);
    if (open) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      blocks.push({ code: true, text: stripHeredoc(body.join('\n') + (body.length ? '\n' : '')) });
    } else if (lines[i].trim() === '') flush();
    else para.push(lines[i]);
  }
  flush();

  let html = '';
  for (const b of blocks) {
    if (b.code) html += `<pre class="highlight plaintext"><code>${escapeHtml(b.text)}</code></pre>`;
    else {
      if (html) html += '\n';
      html += `<p>${b.text.split('\n').map((l) => inline(l.trim())).join('\n')}</p>\n`;
    }
  }

  // MentionFilter and FloorFilter work on text outside and inside <pre>/<code>
  const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>|<[^>]+>)/g);
  html = parts
    .map((p, idx) => {
      if (idx % 2 === 1) {
        if (/^<(pre|code)/.test(p)) return p.replace(new RegExp(`${prefix}@(user[0-9]{1,6})`, 'g'), (_m, pre: string, ph: string) => `${pre}@${users[Number(ph.slice(4)) - 1] ?? ph}`);
        return p;
      }
      let q = p.replace(new RegExp(`${prefix}@(user[0-9]{1,6})`, 'g'), (_m, pre: string, ph: string) => {
        const u = users[Number(ph.slice(4)) - 1] ?? ph;
        return `${pre}<a href="/${u}" class="user-mention" title="@${u}"><i>@</i>${u}</a>`;
      });
      q = q.replace(/#(\d+)([楼樓Ff])/g, (_m, n: string, c: string) => `<a href="#reply${n}" class="at_floor" data-floor="${n}">#${n}${c}</a>`);
      return q;
    })
    .join('');
  return html.trim();
}
