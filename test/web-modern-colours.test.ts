import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';

const repo = path.resolve(import.meta.dirname, '../..');

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

// Tailwind 4 writes every palette colour as oklch(); Chrome keeps that syntax in computed styles, so the driver
// has to convert it (it used to report a white background for a dark page).
describe('web driver: colours written in oklch()', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('reads text, background and control colours as sRGB hex', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-colours-'));
    try {
      const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
      try {
        await s.goto(`${srv.url}/modern-colours.html`);
        const t = await s.capture(path.join(out, 'a'));
        const by = (txt: string) => t.items.find((i) => i.text === txt);
        const h = by('Modern colours');
        assert.ok(h, 'heading found');
        assert.notEqual(h.style?.bg, '#ffffff', 'the dark page background is not reported as white');
        const lum = (hex: string) =>
          Number.parseInt(hex.slice(1, 3), 16) +
          Number.parseInt(hex.slice(3, 5), 16) +
          Number.parseInt(hex.slice(5, 7), 16);
        assert.ok(lum(h.style?.bg ?? '#ffffff') < 150, `dark background, got ${h.style?.bg}`);
        assert.ok(lum(h.style?.fg ?? '#000000') > 700, `light text, got ${h.style?.fg}`);
        const a = by('Accent text');
        assert.ok(a?.style?.fg, 'accent colour present');
        const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt((a.style?.fg ?? '').slice(i, i + 2), 16));
        assert.ok(b > r && b > g, `blue accent, got ${a.style?.fg}`);
        const btn = by('Go');
        assert.ok(btn?.style?.bg && btn.style.bg !== '#ffffff', 'button background present');
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});
