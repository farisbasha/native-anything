import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

/**
 * CSS generated content (`::before`, `::after` with a string `content`) is drawn, and the accessible name computation includes it
 * (accname 1.2, step 2F.ii: "check for CSS generated textual content associated with the current node and include it in the
 * accumulated text"). The web driver used to leave it out, so a link whose only visible text comes from `::before` was listed with an
 * empty name (eighth sample, the header's "+ Bill" at phone width, run 50081006297).
 */
describe('web driver: CSS generated content in names and shown text', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('includes ::before and ::after strings, in order, and leaves out what is not drawn', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-generated-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><head><style>
  body { font: 16px/24px sans-serif; }
  .cta span:first-child { display: none; }
  .cta::before { content: '+ Bill'; }
  .next::after { content: ' \\2192'; }
  .pre::before { content: 'Step 1: '; }
  .quoted::before { content: open-quote; }
  .none::before { content: none; }
  .labelled::before { content: 'Hidden by label'; }
  .counter::before { counter-increment: n; content: counter(n) '. '; }
  .note::after { content: ' (beta)'; color: rgb(200, 0, 0); }
  .glyph::before { content: '\\e900'; }
</style></head><body>
<a class="cta" href="#b"><span>+ New Bill</span><span aria-hidden="true">x</span></a>
<button class="next">Next</button>
<button class="pre">Choose</button>
<button class="none">Plain</button>
<button class="labelled" aria-label="Close">x</button>
<button class="counter">Item</button>
<h2 class="pre">Title</h2>
<p class="note">Reports</p>
<p>Icon <i class="glyph"></i></p>
</body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const items = (await s.tree()).items.filter((i) => ['a', 'button', 'h2'].includes(i.kind ?? ''));
      const by = (kind: string, n = 0) => items.filter((i) => i.kind === kind)[n];
      // the link draws only its ::before: that is its name and what it shows
      assert.equal(by('a').name, '+ Bill');
      assert.equal(by('a').shown, '+ Bill');
      // ::after after the content, ::before before it
      assert.equal(by('button', 0).name, 'Next →');
      assert.equal(by('button', 1).name, 'Step 1: Choose');
      // content: none adds nothing
      assert.equal(by('button', 2).name, 'Plain');
      // aria-label wins over the content, as in the accessible name computation
      assert.equal(by('button', 3).name, 'Close');
      // counters and quotes are not literal strings: left out, the content after them is kept
      assert.equal(by('button', 4).name, 'Item');
      // a heading shows its generated text too
      assert.equal(by('h2').name, 'Step 1: Title');
      // drawn text of a plain element includes its generated text, and the look has a run for it in the pseudo-element's colour
      const all = (await s.tree()).items;
      const note = all.find((i) => i.kind === 'p' && /Reports/.test(i.text));
      assert.equal(note?.text, 'Reports (beta)');
      assert.deepEqual(
        note?.look?.runs?.map((r) => [r.text, r.fg]),
        [
          ['Reports', note?.look?.runs?.[0].fg],
          [' (beta)', '#c80000'],
        ],
      );
      // the link's drawn text is its generated text and its visible child
      assert.equal(by('a').look?.runs?.[0].text, '+ Bill');
      // an icon-font glyph (private use area) is an icon, not text
      assert.equal(all.find((i) => i.kind === 'p' && /Icon/.test(i.text))?.text, 'Icon');
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
