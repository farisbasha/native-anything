import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { AdapterSession, closePooledSessions } from '../../src/core/adapters/command.js';

// The page-facts normaliser of the WordPress proof (packs/wordpress-to-nextjs/examples/theme-unit-test/page-facts.mjs) hides how
// a page is written and must keep what it says. "Must still differ" cases first: each one is a planted defect of PREREG.md.
const repo = path.resolve(import.meta.dirname, '../../..');
const file = path.join(repo, 'packs/wordpress-to-nextjs/examples/theme-unit-test/page-facts.mjs');
const { facts, normaliseBody } = (await import(file)) as {
  facts: (html: string) => string;
  normaliseBody: (v: unknown) => unknown;
};
after(() => closePooledSessions());

const page = (body: string, head = '') =>
  `<!doctype html><html><head><title>Post &#8211; Site</title>${head}</head><body>${body}</body></html>`;
const base = page(
  '<nav aria-label="Primary"><ul><li><a href="/about/">About</a></li><li><a href="/blog/">Blog</a></li></ul></nav>' +
    '<main><h1>Hello &amp; welcome</h1><p>Posted on <time datetime="2013-01-11T20:22:19+00:00">January 11, 2013</time></p>' +
    '<img src="/wp-content/uploads/a.jpg" alt="A bell"><a href="/category/markup/" rel="category tag">Markup</a></main>' +
    '<form role="search" method="get" action="/"><input type="search" name="s"><input type="submit" value="Search"></form>',
  '<link rel="canonical" href="http://127.0.0.1:18110/post/"><link rel="stylesheet" href="/style.css">',
);

describe('wordpress page-facts normaliser', () => {
  it('ignores scripts, styles, classes, attribute order, quotes and whitespace', () => {
    const other = page(
      '<script>self.__next_f=[1]</script><nav class="x" aria-label="Primary">\n  <ul>\n<li class="a"><a class="b" href="/about/">About</a></li>' +
        '<li><a href=\'/blog/\'>Blog</a></li></ul></nav><main class="site"><h1 class="t">Hello &#38; welcome</h1>' +
        '<p>Posted on <time datetime="2013-01-11T20:22:19+00:00" class="d">January 11, 2013</time></p><style>.a{}</style>' +
        '<img alt="A bell" decoding="async" src="/wp-content/uploads/a.jpg"><a rel="category tag" href="/category/markup/">Markup</a></main>' +
        '<form action="/" method="get" role="search"><input name="s" type="search"><input value="Search" type="submit"></form><!-- x -->',
      '<link href="/style2.css" rel="stylesheet"><link href="http://127.0.0.1:18110/post/" rel="canonical">',
    );
    assert.equal(facts(other), facts(base));
  });

  const mustDiffer: [string, string, string][] = [
    ['link target (broken permalink)', '/category/markup/', '/markup/'],
    ['image alt text', 'alt="A bell"', 'alt=""'],
    ['date format', 'January 11, 2013', '2013-01-11'],
    [
      'menu order',
      '<li><a href="/about/">About</a></li><li><a href="/blog/">Blog</a></li>',
      '<li><a href="/blog/">Blog</a></li><li><a href="/about/">About</a></li>',
    ],
    ['canonical link', 'href="http://127.0.0.1:18110/post/"', 'href="http://127.0.0.1:18110/post"'],
    ['a missing category link', '<a href="/category/markup/" rel="category tag">Markup</a>', ''],
    ['the text', 'Hello &amp; welcome', 'Hello welcome'],
    ['a form field', 'name="s"', 'name="q"'],
    ['the time element', 'datetime="2013-01-11T20:22:19+00:00"', 'datetime="2013-01-11"'],
  ];
  for (const [what, from, to] of mustDiffer)
    it(`still sees a changed ${what}`, () => {
      assert.ok(base.includes(from), `fixture lacks ${from}`);
      assert.notEqual(facts(base.replace(from, to)), facts(base));
    });

  it('keeps an XML body whole except its generator element', () => {
    const rss =
      '<?xml version="1.0"?>\n<rss><channel>\n\t<generator>https://wordpress.org/?v=7.2</generator>\n\t<item><title>A</title></item>\n</channel></rss>';
    assert.equal(
      normaliseBody(rss),
      '<?xml version="1.0"?>\n<rss><channel>\n\t<item><title>A</title></item>\n</channel></rss>',
    );
    assert.notEqual(normaliseBody(rss), normaliseBody(rss.replace('<title>A</title>', '<title>B</title>')));
    assert.notEqual(normaliseBody(rss), normaliseBody(rss.replace('<item><title>A</title></item>', '')));
  });

  it('turns a media body into its hash and length, and still sees one changed character', () => {
    const jpeg = `\ufffd\ufffd\ufffd\u0000JFIF${'a\ufffd'.repeat(50_000)}`;
    const out = normaliseBody(jpeg) as string;
    assert.match(out, /^media: sha256 [0-9a-f]{64}, 100008 characters$/);
    assert.notEqual(normaliseBody(jpeg.replace('JFIF', 'JFIX')), out);
    assert.notEqual(normaliseBody(`${jpeg}a`), out);
    assert.equal(normaliseBody(out), out); // idempotent
  });

  it('leaves other bodies unchanged and speaks the adapter protocol', async () => {
    assert.equal(normaliseBody('User-agent: *'), 'User-agent: *');
    const s = await AdapterSession.open({ command: `node ${file}`, kind: 'normaliser', cwd: repo });
    try {
      const r = (await s.call('normalise', {
        items: [
          { kind: 'text', value: base, side: 'old', request: 'r1', method: 'GET', path: '/', status: 200 },
          {
            kind: 'json',
            value: { a: 1 },
            side: 'old',
            request: 'r2',
            method: 'GET',
            path: '/x',
            status: 200,
          },
        ],
      })) as { items: { value: unknown }[] };
      assert.equal(r.items[0].value, facts(base));
      assert.deepEqual(r.items[1].value, { a: 1 });
    } finally {
      await s.close();
    }
  });
});
