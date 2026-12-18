import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { webCommand } from '../src/modes/app/web-cli.js';

/** A state one side did not capture was once left out of the comparison: the rest passed and the run said "all states pass". */
const tree = {
  schema: 'rwa.element-tree.v0',
  source: 'web',
  viewport: { w: 384, h: 200, scale: 1 },
  contentTop: 0,
  contentBottom: 200,
  items: [
    {
      id: 'n0',
      role: 'text',
      name: '',
      text: 'Hello',
      rect: { x: 16, y: 16, w: 60, h: 24 },
      depth: 1,
      interactive: false,
      style: { fg: '#000000', bg: '#ffffff', fontSize: 16 },
    },
  ],
};
const png = PNG.sync.write(
  Object.assign(new PNG({ width: 384, height: 200 }), { data: Buffer.alloc(384 * 200 * 4, 255) }),
);
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-missing-'));
const capture = (name: string, states: string[]) => {
  const d = path.join(root, name);
  fs.mkdirSync(d, { recursive: true });
  for (const s of states) {
    fs.writeFileSync(path.join(d, `${s}.tree.json`), JSON.stringify(tree));
    fs.writeFileSync(path.join(d, `${s}.png`), png);
  }
  return d;
};
const flow = path.join(root, 'flow.json');
fs.writeFileSync(flow, JSON.stringify({ states: [{ name: 'home' }, { name: 'list' }] }));

async function run(args: string[]) {
  const lines: string[] = [];
  const { log, error } = console;
  console.log = (...a: unknown[]) => void lines.push(a.join(' '));
  console.error = (...a: unknown[]) => void lines.push(a.join(' '));
  const out = path.join(root, 'out.json');
  fs.rmSync(out, { force: true });
  try {
    const code = await webCommand(['compare', ...args, '--out', out]);
    return {
      code,
      text: lines.join('\n'),
      report: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : undefined,
    };
  } finally {
    console.log = log;
    console.error = error;
  }
}

const full = capture('full', ['home', 'list']);
const full2 = capture('full2', ['home', 'list']);
const half = capture('half', ['home']);
const empty = capture('empty', []);

for (const mode of [[], ['--pixel']] as string[][]) {
  describe(`rwa web compare ${mode.join(' ')}: a state that was not captured`, () => {
    it('passes when every state is there', async () => {
      const r = await run([full, full2, '--flow', flow, '--noise', `${full},${full2}`, ...mode]);
      assert.equal(r.code, 0, r.text);
      assert.deepEqual(Object.keys(r.report.states).sort(), ['home', 'list']);
    });

    for (const [what, args] of [
      ['the port lacks it', [full, half]],
      ['the original lacks it', [half, full]],
      ['the port has nothing at all', [full, empty]],
      ['both lack it and the flow names it', [half, half, '--flow', flow]],
      ['a noise capture lacks it', [full, full2, '--noise', `${full},${half}`]],
      ['--state names it and the port lacks it', [full, half, '--state', 'list']],
    ] as [string, string[]][])
      it(`fails when ${what}`, async () => {
        const r = await run([...args, ...mode]);
        assert.equal(r.code, 1, r.text);
        assert.equal(r.report.states.list.verdict, 'fail');
        assert.equal(r.report.states.list.notCaptured, true);
        assert.match(JSON.stringify(r.report.states.list), /list.*was not captured/);
        assert.match(r.text, /FAIL.* list/);
        assert.doesNotMatch(r.text, /all \d+ states pass/);
      });

    it('judges only what --state chooses', async () => {
      const r = await run([full, half, '--state', 'home', ...mode]);
      assert.equal(r.code, 0, r.text);
      assert.deepEqual(Object.keys(r.report.states), ['home']);
    });
  });
}

/** A port page that never loaded (navigation error page, a crash before the first render) leaves a capture with nothing on it: no
 * element with text, a name or a size. Judging it would turn "the app did not run" into a pixel or structure finding, and a planted
 * defect that only broke the build or the start would count as caught. Such a state is not captured. */
const blankTree = { ...tree, items: [] };
const blank = (() => {
  const d = path.join(root, 'blank');
  fs.mkdirSync(d, { recursive: true });
  for (const s of ['home', 'list']) {
    fs.writeFileSync(path.join(d, `${s}.tree.json`), JSON.stringify(s === 'list' ? blankTree : tree));
    fs.writeFileSync(path.join(d, `${s}.png`), png);
  }
  return d;
})();
for (const mode of [[], ['--pixel']] as string[][]) {
  describe(`rwa web compare ${mode.join(' ')}: a port page that did not load`, () => {
    it('is not captured (a failure nobody judged), never a finding about the page', async () => {
      const r = await run([full, blank, '--flow', flow, ...mode]);
      assert.equal(r.code, 1, r.text);
      assert.equal(r.report.states.list.notCaptured, true, JSON.stringify(r.report.states.list));
      assert.match(JSON.stringify(r.report.states.list), /did not load/);
      assert.equal(r.report.states.home.notCaptured, undefined);
    });

    it("marks it as the port's page not rendering (the original loaded, the port was captured)", async () => {
      const r = await run([full, blank, '--flow', flow, ...mode]);
      assert.equal(r.report.states.list.notLoaded, 'port');
    });

    it('does not mark a state the harness did not capture, or an original that did not load', async () => {
      const gone = await run([full, half, '--flow', flow, ...mode]);
      assert.equal(gone.report.states.list.notLoaded, undefined);
      const origBlank = await run([blank, full, '--flow', flow, ...mode]);
      assert.equal(origBlank.report.states.list.notCaptured, true);
      assert.equal(origBlank.report.states.list.notLoaded, undefined);
    });
  });
}
