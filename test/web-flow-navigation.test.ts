import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome } from '../src/modes/app/drivers/web/capture.js';
import { captureFlow } from '../src/modes/app/drivers/web/flow.js';

describe('web flow: an action that loads a new page (Chrome)', () => {
  const haveChrome = (() => {
    try {
      return Boolean(findChrome());
    } catch {
      return false;
    }
  })();
  it('follows a link, a form handler that sets location.href after a request, and Enter that submits a form', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-nav-'));
    // a multi-page site of the jQuery kind: the sign-in handler waits for "a request" (a timer), then moves to another page
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>start</title><a href="page2.html">Next</a>
<form id="f"><input id="u"><button type="submit">Sign in</button></form>
<script>document.getElementById('f').addEventListener('submit', (e) => { e.preventDefault(); setTimeout(() => { location.href = 'page2.html?from=form'; }, 150); });</script>`,
    );
    fs.writeFileSync(
      path.join(dir, 'page2.html'),
      `<!doctype html><title>two</title><p id="p"></p><script>document.getElementById('p').textContent = 'second page ' + location.search + ' ' + Math.random().toFixed(6);</script>`,
    );
    // a page that sends the visitor away while it loads, as a dashboard does when nobody is signed in
    fs.writeFileSync(
      path.join(dir, 'guard.html'),
      `<!doctype html><title>guard</title><script>location.href = 'page2.html?from=guard';</script>`,
    );
    const out = path.join(dir, 'out');
    try {
      const trees = await captureFlow({
        target: dir,
        outDir: out,
        device: 'desktop-1280',
        flow: {
          states: [
            { name: 'link', actions: [{ tap: 'Next' }] },
            { name: 'form', actions: [{ click: 'button[type=submit]' }] },
            { name: 'enter', actions: [{ keys: { selector: '#u', text: 'a' } }, { press: 'Enter' }] },
            { name: 'direct', start: '/page2.html' },
            { name: 'redirected', start: '/guard.html' },
          ],
        },
      });
      const text = (t: { items: { text: string }[] }) =>
        t.items.map((i) => i.text).find((x) => x.startsWith('second page'));
      const rnd = (t: { items: { text: string }[] }) => text(t)?.split(' ').pop();
      assert.ok(text(trees.link) && !text(trees.link)?.includes('from=form'), text(trees.link));
      assert.ok(text(trees.form)?.startsWith('second page ?from=form '), text(trees.form));
      assert.ok(text(trees.enter)?.startsWith('second page ?from=form '), text(trees.enter));
      // the new page's random sequence is restarted, as after a direct load
      assert.equal(rnd(trees.link), rnd(trees.direct));
      assert.equal(rnd(trees.form), rnd(trees.direct));
      assert.ok(text(trees.redirected)?.startsWith('second page ?from=guard '), text(trees.redirected));
      assert.equal(rnd(trees.redirected), rnd(trees.direct));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a running clock lets a Date.now-timed animation finish; the default frozen clock does not', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-clock-'));
    // a fade timed the way jQuery times it: Date.now() read on every animation frame, done after 300 ms
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title><p id="p">start</p><button id="b">Go</button><script>
document.getElementById('b').onclick = () => { const t0 = Date.now(); const tick = () => { if (Date.now() - t0 >= 300) document.getElementById('p').textContent = 'faded in at ' + new Date().getUTCFullYear(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
</script>`,
    );
    const states = [{ name: 'faded', actions: [{ tap: 'Go' }, { wait: 600 }] }];
    try {
      const frozen = await captureFlow({
        target: dir,
        outDir: path.join(dir, 'a'),
        device: 'desktop-1280',
        flow: { states },
      });
      const running = await captureFlow({
        target: dir,
        outDir: path.join(dir, 'b'),
        device: 'desktop-1280',
        flow: { now: '2030-01-15T09:00:00Z', clock: 'running', states },
      });
      const texts = (t: { items: { text: string }[] }) => t.items.map((i) => i.text).filter(Boolean);
      assert.ok(texts(frozen.faded).includes('start'), texts(frozen.faded).join(' | '));
      assert.ok(texts(running.faded).includes('faded in at 2030'), texts(running.faded).join(' | '));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
