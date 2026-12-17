import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { stagePacks } from '../src/core/packs/catalog.js';
import { stagingLedger } from '../src/core/packs/stage.js';
import { writeEntry } from './helpers/ledger.js';
import { makePack, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

/**
 * A repo-like root with two packs. Its `proofs/` folder is an old snapshot that knows only alpha-to-beta; the "remote"
 * ledger (what a pull returns) has verified beta-to-gamma since. This is how 0.4.0-alpha.1 shipped 5 of 8 verified
 * packs: the old snapshot was used because it existed.
 */
function makeRoot(name: string): { root: string; remote: string } {
  const root = path.join(tmp, name);
  fs.mkdirSync(path.join(root, 'packs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), '{}');
  for (const id of ['alpha-to-beta', 'beta-to-gamma']) {
    const [from, to] = id.split('-to-');
    const src = makePack(tmp, (m, dir) => {
      m.id = id;
      m.from = { framework: from, tested_versions: [`${from} 1`] };
      m.to = { framework: to, tested_versions: [`${to} 2`] };
      const skill = path.join(dir, 'SKILL.md');
      fs.writeFileSync(skill, fs.readFileSync(skill, 'utf8').replace('alpha-to-beta', id));
    });
    fs.cpSync(src, path.join(root, 'packs', id), { recursive: true });
  }
  writeEntry(path.join(root, 'proofs'), { pack: 'alpha-to-beta', runId: '111' });
  const remote = path.join(tmp, `${name}-remote`);
  writeEntry(remote, { pack: 'alpha-to-beta', runId: '111' });
  writeEntry(remote, { pack: 'beta-to-gamma', runId: '222' });
  return { root, remote };
}

/** A pull that copies `remote` over `dest`, like `rwa ledger pull --dir dest`. */
const pullFrom = (remote: string) => (dest: string) => {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(remote, dest, { recursive: true });
  return true;
};
const failingPull = () => false;

describe('staging ledger (prepack)', () => {
  it('pulls a fresh ledger even when an old proofs/ folder exists, so packs verified since are shipped', () => {
    const { root, remote } = makeRoot('fresh');
    let pulled = 0;
    const s = stagingLedger(root, {
      env: {},
      pull: (d) => {
        pulled++;
        return pullFrom(remote)(d);
      },
    });
    assert.equal(pulled, 1);
    assert.ok(s.ok);
    assert.equal(s.source, 'pulled');
    const r = stagePacks(root, path.join(tmp, 'fresh-out'), { ledger: s.ledger });
    assert.deepEqual(r.shipped, ['alpha-to-beta', 'beta-to-gamma']);
  });

  it('a shipped pack is copied without its examples/ (sample ports may be copyleft)', () => {
    const { root, remote } = makeRoot('no-examples');
    const s = stagingLedger(root, { env: {}, pull: pullFrom(remote) });
    assert.ok(s.ok);
    const ex = path.join(root, 'packs', 'alpha-to-beta', 'examples', 'site');
    fs.mkdirSync(ex, { recursive: true });
    fs.writeFileSync(path.join(ex, 'LICENSE'), 'GPL-2.0-or-later\n');
    const out = path.join(tmp, 'no-examples-out');
    stagePacks(root, out, { ledger: s.ledger });
    assert.ok(fs.existsSync(path.join(out, 'alpha-to-beta', 'pack.yaml')));
    assert.ok(!fs.existsSync(path.join(out, 'alpha-to-beta', 'examples')));
  });

  it('the old snapshot alone ships fewer packs (the bug this guards against)', () => {
    const { root } = makeRoot('stale');
    const r = stagePacks(root, path.join(tmp, 'stale-out'));
    assert.deepEqual(r.shipped, ['alpha-to-beta']);
  });

  it('a failed pull stops the packaging instead of falling back to the old snapshot', () => {
    const { root } = makeRoot('offline');
    const s = stagingLedger(root, { env: {}, pull: failingPull });
    assert.equal(s.ok, false);
    if (!s.ok) assert.match(s.error, /could not be pulled/);
  });

  it('RWA_ALLOW_NO_LEDGER=1 ships no pack, even with an old snapshot on disk', () => {
    const { root } = makeRoot('none');
    const s = stagingLedger(root, { env: { RWA_ALLOW_NO_LEDGER: '1' }, pull: failingPull });
    assert.ok(s.ok);
    assert.equal(s.source, 'none');
    assert.deepEqual(stagePacks(root, path.join(tmp, 'none-out'), { ledger: s.ledger }).shipped, []);
  });

  it('RWA_LEDGER names a folder on purpose: no pull, that folder decides', () => {
    const { root, remote } = makeRoot('env');
    const s = stagingLedger(root, {
      env: { RWA_LEDGER: remote },
      pull: () => assert.fail('must not pull when RWA_LEDGER is set'),
    });
    assert.ok(s.ok);
    assert.equal(s.source, 'env');
    assert.equal(s.ledger.entries.length, 2);
    const missing = stagingLedger(root, { env: { RWA_LEDGER: path.join(tmp, 'nope') }, pull: failingPull });
    assert.equal(missing.ok, false);
  });
});
