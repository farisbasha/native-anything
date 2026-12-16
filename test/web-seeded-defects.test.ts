import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { webCommand } from '../src/modes/app/web-cli.js';

// The seeded defects of the two verified web packs (Angular to React, Vue to React), captured on a hosted runner and committed
// (examples/web-trust/seeded). The current judge re-judges them offline; the expected table is the one in
// docs/trust/web-default-defects.md. A change that moves a verdict must change both, on purpose.
const seeded = path.resolve(import.meta.dirname, '../../examples/web-trust/seeded');

type Row = [structural: string, pixel: string, strict: string];

/** The states each defect was recorded in (only those it changes are committed): judged by name, so a lost file fails the run. */
const RECORDED: Record<string, string> = {
  'active-class-dropped': 'home',
  'block-shifted': 'home',
  'colour-slightly-off': 'article,home',
  'element-missing': 'home',
  'nbsp-dropped': 'article',
  'text-changed': 'home',
  'text-node-split-counter': 'article',
  'text-node-split-link': 'article',
  'whitespace-lost': 'article',
};

const EXPECTED: Record<string, Record<string, Row>> = {
  'angular-to-react': {
    'active-class-dropped': ['fail', 'fail', 'fail'],
    'block-shifted': ['fail', 'fail', 'fail'],
    'colour-slightly-off': ['fail', 'fail', 'fail'],
    'element-missing': ['fail', 'fail', 'fail'],
    'nbsp-dropped': ['fail', 'fail', 'fail'],
    'text-changed': ['fail', 'fail', 'fail'],
    // sub-pixel glyph edges only (6 px of 482 px of ink around them): the default allows it, the strict budget does not
    'text-node-split-counter': ['pass', 'pass', 'fail'],
    'whitespace-lost': ['fail', 'fail', 'fail'],
  },
  'vue-to-react': {
    'block-shifted': ['fail', 'fail', 'fail'],
    'colour-slightly-off': ['fail', 'fail', 'fail'],
    'element-missing': ['fail', 'fail', 'fail'],
    'text-changed': ['fail', 'fail', 'fail'],
    'text-node-split-counter': ['pass', 'pass', 'fail'],
    'text-node-split-link': ['pass', 'pass', 'fail'],
    'whitespace-lost': ['fail', 'fail', 'fail'],
  },
  'react-vite-to-nextjs': {
    'active-class-dropped': ['fail', 'fail', 'fail'],
    // nothing on the screen changes: only the structural check, which reads declared states, can see it
    'aria-current-dropped': ['fail', 'pass', 'pass'],
    'block-shifted': ['fail', 'fail', 'fail'],
    'colour-slightly-off': ['fail', 'fail', 'fail'],
    'element-missing': ['fail', 'fail', 'fail'],
    'hash-redirect-dropped': ['fail', 'fail', 'fail'],
    'text-changed': ['fail', 'fail', 'fail'],
    // the same text in one node instead of three, and here not one pixel moves: no check sees it
    'text-node-split-counter': ['pass', 'pass', 'pass'],
    'whitespace-lost': ['pass', 'fail', 'fail'],
  },
};
/** Defects that change no pixel at all, so the strict budget cannot catch them either. */
const NO_PIXEL: Record<string, string[]> = {
  'react-vite-to-nextjs': ['aria-current-dropped', 'text-node-split-counter'],
};

/** Where a pack's recording differs from the list above. */
const RECORDED_IN: Record<string, Record<string, string>> = {
  'react-vite-to-nextjs': {
    'colour-slightly-off': 'article,home',
    'text-node-split-counter': 'article,home',
    'whitespace-lost': 'article',
    'active-class-dropped': 'home',
    'aria-current-dropped': 'home',
    'hash-redirect-dropped': 'article',
  },
};

async function verdict(args: string[]): Promise<string> {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-seeded-')), 'r.json');
  const log = console.log;
  const err = console.error;
  console.log = () => undefined;
  console.error = () => undefined;
  try {
    await webCommand(['compare', ...args, '--out', out]);
  } finally {
    console.log = log;
    console.error = err;
  }
  const states = JSON.parse(fs.readFileSync(out, 'utf8')).states as Record<
    string,
    { verdict: string; notCaptured?: boolean }
  >;
  assert.ok(!Object.values(states).some((s) => s.notCaptured), 'a recorded state is missing');
  return Object.values(states).some((s) => s.verdict === 'fail') ? 'fail' : 'pass';
}

for (const [pack, defects] of Object.entries(EXPECTED)) {
  describe(`seeded defects of ${pack}, re-judged offline`, () => {
    const dir = path.join(seeded, pack);
    const ref = path.join(dir, 'original-a');
    const noise = `${ref},${path.join(dir, 'original-b')}`;

    it('has a folder for every expected defect and no other', () => {
      const found = fs
        .readdirSync(dir)
        .filter((n) => !n.startsWith('original'))
        .sort();
      assert.deepEqual(found, Object.keys(defects).sort());
    });

    it('the original against its second capture is clean for every check', async () => {
      const b = path.join(dir, 'original-b');
      assert.equal(await verdict([ref, b]), 'pass');
      assert.equal(await verdict([ref, b, '--pixel', '--device', 'desktop-1280', '--tolerant']), 'pass');
      assert.equal(await verdict([ref, b, '--pixel', '--device', 'desktop-1280', '--noise', noise]), 'pass');
    });

    for (const [name, want] of Object.entries(defects)) {
      it(`${name}: structural, pixel (default thresholds), pixel strict = ${want.join(', ')}`, async () => {
        const port = path.join(dir, name);
        const only = ['--state', RECORDED_IN[pack]?.[name] ?? RECORDED[name]];
        const got = [
          await verdict([ref, port, ...only]),
          await verdict([ref, port, ...only, '--pixel', '--device', 'desktop-1280', '--tolerant']),
          await verdict([ref, port, ...only, '--pixel', '--device', 'desktop-1280', '--noise', noise]),
        ];
        assert.deepEqual(got, want);
      });
    }

    it('the strict budget catches all that move a pixel, and the default checks together all but the sub-pixel splits', () => {
      assert.deepEqual(
        Object.keys(defects).filter((n) => defects[n][2] === 'pass'),
        NO_PIXEL[pack] ?? [],
      );
      const missed = Object.entries(defects)
        .filter(([, r]) => r[0] === 'pass' && r[1] === 'pass')
        .map(([n]) => n);
      assert.ok(
        missed.every((n) => n.includes('split')),
        `missed by the default: ${missed.join(', ')}`,
      );
    });
  });
}
