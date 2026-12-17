import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, describe, it } from 'node:test';

import { VERSION } from '../src/cli-help.js';
import { DEFAULT_THRESHOLDS } from '../src/core/scoring.js';
import { createImage, fillRect } from '../src/core/util/png.js';
import { loadNoiseFloor, selftestProblems } from '../src/modes/app/selftest/cmd.js';
import { type Fixture, loadFixture, reproduceRecorded } from '../src/modes/app/selftest/fixture.js';
import { judgePair } from '../src/modes/app/selftest/judge.js';
import { MUTATIONS } from '../src/modes/app/selftest/mutations.js';
import { moveBox, prng } from '../src/modes/app/selftest/pixels.js';
import {
  applyBlocks,
  renderMarkdown,
  renderSvg,
  runSelftest,
  type SelftestResult,
} from '../src/modes/app/selftest/selftest.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fixtureDir = path.join(repo, 'examples/streakly-swiftui/trust');
const committed = path.join(repo, 'docs/trust/selftest.json');

describe('selftest: recorded Streakly captures', () => {
  let fx: Fixture;
  let result: SelftestResult;
  before(() => {
    fx = loadFixture(fixtureDir);
    result = runSelftest(fx, VERSION, loadNoiseFloor(fixtureDir));
  });

  it('re-judging the recorded final pairs reproduces the recorded verdicts and numbers exactly', () => {
    const rows = reproduceRecorded(fx);
    assert.equal(rows.length, 5);
    for (const r of rows)
      assert.ok(r.ok, `${r.screen}: ${r.recorded} ${r.recordedInk}% vs ${r.now} ${r.inkMatch}%`);
  });

  it('the catalogue has unique ids and at least 20 planted defect types', () => {
    const ids = MUTATIONS.map((m) => m.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(MUTATIONS.filter((m) => !m.benign).length >= 20);
  });

  it('every clean pair passes and every real earlier defect is flagged', () => {
    assert.equal(result.summary.clean.falseAlarms, 0);
    assert.equal(result.summary.real.caught, result.summary.real.defects);
    assert.ok(result.summary.real.defects >= 5);
  });

  it('counts add up and nothing is hidden: misses are listed', () => {
    const s = result.summary.planted;
    assert.equal(s.caught + s.missed, s.trials);
    assert.ok(s.catchRate > 0 && s.catchRate < 100, 'a 0 % or 100 % catch rate would be suspicious');
    const missed = result.mutations
      .flatMap((m) => m.trials)
      .filter((t) => t.outcome === 'missed' && !isBenign(t));
    assert.equal(missed.length, s.missed);
    assert.ok(result.summary.missedIds.length > 0);
  });

  it('known-easy defects are caught everywhere they apply (sanity floor)', () => {
    for (const id of ['shift-x-3pt', 'shift-y-3pt', 'row-dropped', 'icon-hidden', 'a11y-label-wrong']) {
      const m = result.mutations.find((x) => x.id === id);
      assert.ok(m && m.trials.length > 0, id);
      assert.equal(m.missed, 0, `${id} missed`);
    }
  });

  it('the status-bar and text-box probes are not false alarms', () => {
    for (const id of ['benign-status-bar', 'benign-text-box'])
      assert.equal(result.mutations.find((m) => m.id === id)?.falseAlarms, 0, id);
  });

  it('is deterministic and the committed result is current', () => {
    assert.equal(fs.existsSync(committed), true, 'run: rwa selftest --out docs/trust');
    // A release bump changes toolVersion only; everything else must match the committed result exactly.
    const noVersion = (t: string) => t.replace(/^\s*"toolVersion": "[^"]*",?\n/m, '');
    assert.equal(
      noVersion(`${JSON.stringify(result, null, 2)}\n`),
      noVersion(fs.readFileSync(committed, 'utf8')),
    );
  });

  it('renders a Markdown report and a well-formed SVG card with the real numbers', () => {
    const md = renderMarkdown(result);
    for (const m of result.mutations) assert.ok(md.includes(`\`${m.id}\``), m.id);
    assert.ok(md.includes(`${result.summary.planted.caught}/${result.summary.planted.trials}`));
    const svg = renderSvg(result);
    assert.ok(svg.startsWith('<svg ') && svg.trimEnd().endsWith('</svg>'));
    assert.ok(svg.includes(`${result.summary.planted.caught}/${result.summary.planted.trials}`));
    assert.equal((svg.match(/<svg/g) ?? []).length, 1);
    assert.ok(!/NaN|undefined/.test(svg));
  });

  it('the numbers in README.md and docs/trust.md are the generated ones', () => {
    for (const f of ['README.md', 'docs/trust.md']) {
      const text = fs.readFileSync(path.join(repo, f), 'utf8');
      assert.equal(
        applyBlocks(text, result),
        text,
        `${f} has stale trust numbers: rwa selftest --out docs/trust --docs README.md,docs/trust.md`,
      );
      assert.ok(text.includes(`${result.summary.planted.caught} of ${result.summary.planted.trials}`), f);
    }
  });

  it('the gate flags a stale file, a missing floor and a regression', () => {
    const text = `${JSON.stringify(result, null, 2)}\n`;
    assert.deepEqual(selftestProblems(result, { fixture: 'f', minCatch: 1 }, text), []);
    assert.ok(
      selftestProblems(result, { fixture: 'f', minCatch: 100 }, text).some((p) => p.includes('floor')),
    );
    assert.ok(
      selftestProblems(result, { fixture: 'f', check: committed }, `${text} `).some((p) =>
        p.includes('stale'),
      ),
    );
    const bad = structuredClone(result);
    bad.reproduction[0].ok = false;
    bad.summary.clean.falseAlarms = 1;
    assert.equal(selftestProblems(bad, { fixture: 'f' }, text).length, 2);
  });
});

const isBenign = (t: { outcome: string }) => t.outcome === 'false-alarm';

describe('selftest: building blocks', () => {
  const ctx = {
    scale: 3,
    statusBarPt: 10,
    homeIndicatorPt: 5,
    flats: ['#FFFFFF'],
    thresholds: DEFAULT_THRESHOLDS,
  };
  const screen = () => {
    const img = createImage(90, 180);
    fillRect(img, 30, 60, 24, 9, [0, 0, 0]);
    return img;
  };

  it('judgePair passes an identical pair and fails a moved element, naming the check', () => {
    const els = [{ label: 'Title', x: 10, y: 20, w: 8, h: 3 }];
    assert.equal(judgePair(screen(), screen(), els, els, ctx).status, 'pass');
    const moved = screen();
    moveBox(moved, { x0: 30, y0: 60, x1: 54, y1: 69 }, 9, 0);
    const e = judgePair(screen(), moved, els, [{ ...els[0], x: 13 }], ctx);
    assert.notEqual(e.status, 'pass');
    assert.ok(e.fired.includes('frames-off') || e.fired.includes('ink'));
  });

  it('moveBox moves content and leaves the surrounding colour behind', () => {
    const img = screen();
    moveBox(img, { x0: 30, y0: 60, x1: 54, y1: 69 }, 6, 0);
    const px = (x: number, y: number) => img.data[(y * img.width + x) * 4];
    assert.equal(px(31, 62), 255);
    assert.equal(px(58, 62), 0);
  });

  it('the PRNG is deterministic', () => {
    const a = prng(7);
    const b = prng(7);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  });
});
