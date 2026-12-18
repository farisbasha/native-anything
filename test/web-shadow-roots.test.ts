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
 * Open shadow roots are drawn and read by screen readers, so the element tree reads them too (#637): the Next.js App Router puts
 * its route announcer in one (`<next-route-announcer>`), where the Pages Router writes the same title into a light-DOM `<p>`. The
 * tree walks the flat tree: a host's shadow children instead of its light children, and at a `<slot>` the elements assigned to
 * it. A closed shadow root cannot be read by a page script and stays out.
 */
describe('web driver: open shadow roots', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('lists what an open shadow root draws, once, with its look, and nothing of a closed one', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-shadow-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="font:16px/24px sans-serif;margin:0">
<p>Light text</p>
<x-card id="card"><span>Slotted words</span></x-card>
<x-closed id="closed"></x-closed>
<x-frost id="frost"></x-frost>
<next-route-announcer id="ann"></next-route-announcer>
<script>
  const card = document.getElementById('card').attachShadow({ mode: 'open' });
  card.innerHTML = '<div style="background:#eeeeff;padding:8px"><b>Shadow title</b> <slot></slot>' +
    '<button aria-labelledby="lbl"><span id="lbl">Save</span></button></div>';
  document.getElementById('closed').attachShadow({ mode: 'closed' }).innerHTML = '<p>Closed words</p>';
  const frost = document.getElementById('frost');
  frost.style.cssText = 'display:block;backdrop-filter:blur(4px);background:rgba(255,255,255,0.5)';
  frost.attachShadow({ mode: 'open' }).innerHTML = '<p style="margin:0">On the frosted bar</p>';
  const ann = document.getElementById('ann').attachShadow({ mode: 'open' });
  ann.innerHTML = '<div aria-live="assertive" id="__next-route-announcer__" role="alert" style="position:absolute;border:0;' +
    'height:1px;margin:-1px;padding:0;width:1px;clip:rect(0 0 0 0);overflow:hidden;white-space:nowrap;word-wrap:normal">Dashboard</div>';
</script>
</body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(srv.url);
      const items = (await s.tree()).items;
      const texts = items.map((i) => i.text || i.name).filter(Boolean);
      const one = (t: string) => {
        const hits = items.filter((i) => i.text === t);
        assert.equal(hits.length, 1, `${t} is listed once: ${texts.join(' | ')}`);
        return hits[0];
      };
      one('Light text');
      one('Shadow title');
      // slotted light content is drawn inside the shadow tree: listed once, on the shadow's painted box
      assert.equal(one('Slotted words').look?.bg, '#eeeeff');
      // aria-labelledby resolves in the shadow root the button lives in
      const save = items.find((i) => i.role === 'button');
      assert.equal(save?.name, 'Save');
      // the App Router's announcer: visually hidden, as the Pages Router's <p aria-live> is
      const ann = one('Dashboard');
      assert.equal(ann.visuallyHidden, true);
      assert.ok(!texts.includes('Closed words'), 'a closed shadow root is not read');
      // text drawn ON a blurring layer is not under it: the host is its own ancestor across the boundary
      assert.equal(one('On the frosted bar').underBackdrop, undefined);
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('names a control by the text slotted into it, and lists that text once', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-slot-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="font:16px/24px sans-serif"><x-btn>Save draft</x-btn>
<script>
  document.querySelector('x-btn').attachShadow({ mode: 'open' }).innerHTML = '<button style="color:#c00"><slot></slot></button>';
</script></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(srv.url);
      const items = (await s.tree()).items;
      const buttons = items.filter((i) => i.role === 'button');
      assert.equal(buttons.length, 1);
      assert.equal(buttons[0].name, 'Save draft');
      assert.equal(buttons[0].text, 'Save draft');
      // drawn in the shadow button's colour, which the slotted text inherits
      assert.equal(buttons[0].look?.runs?.[0]?.fg, '#cc0000');
      assert.equal(
        items.filter((i) => (i.text || '').includes('Save draft')).length,
        1,
        JSON.stringify(items),
      );
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('leaves a page without shadow roots as it was', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-noshadow-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="font:16px/24px sans-serif"><x-plain><span>Light child of a custom element</span></x-plain></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(srv.url);
      const texts = (await s.tree()).items.map((i) => i.text);
      assert.deepEqual(
        texts.filter((t) => t === 'Light child of a custom element'),
        ['Light child of a custom element'],
      );
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
