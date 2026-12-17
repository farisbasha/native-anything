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
 * The text of an element is what the browser draws. React writes `#{tag}` as two adjacent text nodes ("#", "security") and the
 * browser draws "#security"; the web driver used to join an element's text nodes with a space ("# security"), a character nobody
 * sees (seventh sample, run 50015560229). Adjacent text nodes join as they are; a comment between them (server-rendered React
 * writes `<!-- -->`) draws nothing; an element between them keeps the separating space it always had.
 */
describe('web driver: the text of an element is its text nodes as drawn', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('joins adjacent text nodes without adding a space', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-textnodes-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="font:16px/24px sans-serif">
<p id="ssr">#<!-- -->security</p>
<p id="client"></p>
<p id="spaced">Due <!-- -->today</p>
<p id="br">first<br>second</p>
<p id="one">two words</p>
<script>
  const p = document.getElementById('client');
  p.appendChild(document.createTextNode('#'));
  p.appendChild(document.createTextNode('redis'));
</script></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const texts = (await s.tree()).items.filter((i) => i.kind === 'p').map((i) => i.text);
      assert.deepEqual(texts, ['#security', '#redis', 'Due today', 'first second', 'two words']);
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
