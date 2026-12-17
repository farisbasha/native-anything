import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome } from '../src/modes/app/drivers/web/capture.js';
import { captureFlow, loadFlow } from '../src/modes/app/drivers/web/flow.js';

const writeFlow = (flow: unknown) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-flow-'));
  const file = path.join(dir, 'flow.json');
  fs.writeFileSync(file, JSON.stringify(flow));
  return { dir, file };
};

describe('web flow: actions are checked when the file is read', () => {
  it('refuses an action the driver does not know, instead of skipping it', () => {
    const { dir, file } = writeFlow({
      states: [{ name: 'a', actions: [{ tap: 'Go' }, { hover: '.menu' }] }],
    });
    try {
      assert.throws(() => loadFlow(file), /state "a": every action needs exactly one of .*"hover"/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('refuses an unknown clock', () => {
    const { dir, file } = writeFlow({ clock: 'fast', states: [{ name: 'a' }] });
    try {
      assert.throws(() => loadFlow(file), /"clock" must be "frozen" or "running"/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('refuses an action with two verbs and accepts every known one', () => {
    const two = writeFlow({ states: [{ name: 'a', actions: [{ tap: 'Go', click: 'button' }] }] });
    const ok = writeFlow({
      states: [
        {
          name: 'a',
          actions: [
            { tap: 'Go', nth: 1 },
            { click: 'b' },
            { type: { selector: 'i', text: 'x' } },
            { goto: '/' },
            { wait: 1 },
            { keys: { selector: 'i', text: 'x' } },
            { press: 'Enter', selector: 'i' },
            { select: { selector: 's', value: 'v' } },
          ],
        },
      ],
    });
    try {
      assert.throws(() => loadFlow(two.file), /exactly one/);
      assert.equal(loadFlow(ok.file).states[0].actions?.length, 8);
    } finally {
      fs.rmSync(two.dir, { recursive: true, force: true });
      fs.rmSync(ok.dir, { recursive: true, force: true });
    }
  });
});

describe('web flow: keys, press and select (Chrome)', () => {
  const haveChrome = (() => {
    try {
      return Boolean(findChrome());
    } catch {
      return false;
    }
  })();
  it('types with real key events, presses Enter on a form and chooses an option', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-keys-'));
    // Counts the key events a person's typing fires; a form submitted by Enter; a select whose change handler writes the choice.
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title>
<form id="f"><input id="q"><button>Go</button></form>
<p id="log"></p><p id="sent"></p>
<select id="s"><option value="a">A</option><option value="b">B</option></select><p id="chosen"></p>
<script>
const n = { keydown: 0, keypress: 0, input: 0, keyup: 0 };
const q = document.getElementById('q');
for (const k of Object.keys(n)) q.addEventListener(k, () => { n[k]++; document.getElementById('log').textContent = Object.entries(n).map(([a, b]) => a + ' ' + b).join(', '); });
document.getElementById('f').addEventListener('submit', (e) => { e.preventDefault(); document.getElementById('sent').textContent = 'sent ' + q.value; });
document.getElementById('s').addEventListener('change', (e) => { document.getElementById('chosen').textContent = 'chose ' + e.target.value; });
</script>`,
    );
    const out = path.join(dir, 'out');
    try {
      const trees = await captureFlow({
        target: dir,
        outDir: out,
        device: 'desktop-1280',
        flow: {
          states: [
            { name: 'typed', actions: [{ keys: { selector: '#q', text: 'Ab 1' } }] },
            { name: 'entered', actions: [{ keys: { selector: '#q', text: 'hi' } }, { press: 'Enter' }] },
            { name: 'chosen', actions: [{ select: { selector: '#s', value: 'b' } }] },
          ],
        },
      });
      const texts = (t: { items: { text: string }[] }) => t.items.map((i) => i.text).filter(Boolean);
      assert.ok(
        texts(trees.typed).includes('keydown 4, keypress 4, input 4, keyup 4'),
        texts(trees.typed).join(' | '),
      );
      assert.ok(texts(trees.entered).includes('sent hi'), texts(trees.entered).join(' | '));
      assert.ok(texts(trees.chosen).includes('chose b'), texts(trees.chosen).join(' | '));
      await assert.rejects(
        captureFlow({
          target: dir,
          outDir: out,
          device: 'desktop-1280',
          flow: { states: [{ name: 'x', actions: [{ select: { selector: '#s', value: 'nope' } }] }] },
        }),
        /no <select> at "#s" with an option "nope"/,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
