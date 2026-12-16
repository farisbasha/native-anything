import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { parseConfig } from '../src/core/config.js';
import type { RunRecord } from '../src/core/records.js';
import { validateParityReport } from '../src/core/schema/validate.js';
import { restoreCommands, variantCommands } from '../src/modes/app/drivers/android/appearance.js';
import {
  appleLocale,
  contentSizeFor,
  displayCalls,
  localeCalls,
  restoreCalls,
} from '../src/modes/app/drivers/ios/appearance.js';
import { buildVariantsBlock, formatVariants } from '../src/modes/app/matrix/report.js';
import { variantConfig } from '../src/modes/app/matrix/run.js';
import { DEFAULT_MATRIX, expandMatrix, isBase, isRtl, variantId } from '../src/modes/app/matrix/variants.js';

const repo = path.resolve(import.meta.dirname, '../..');

describe('matrix expansion', () => {
  it('the default matrix is the base plus one axis at a time: 5 variants, not 12', () => {
    const v = expandMatrix(DEFAULT_MATRIX);
    assert.deepEqual(
      v.map((x) => x.id),
      ['light-f1-en', 'dark-f1-en', 'light-f1.3-en', 'light-f2-en', 'light-f1-ar'],
    );
    assert.ok(isBase(v[0]) && !isBase(v[1]));
    assert.equal(v[4].rtl, true);
    assert.equal(v[0].rtl, false);
  });
  it('cross expands every combination and refuses more than maxVariants', () => {
    assert.equal(expandMatrix({ ...DEFAULT_MATRIX, strategy: 'cross' }).length, 12);
    assert.throws(
      () => expandMatrix({ ...DEFAULT_MATRIX, strategy: 'cross', maxVariants: 8 }),
      /12 variants \(limit 8\)/,
    );
  });
  it('an explicit list wins, duplicates are dropped, bad values are rejected', () => {
    const v = expandMatrix({
      variants: [{ appearance: 'dark' }, { appearance: 'dark' }, { fontScale: 1.5, locale: 'pt-BR' }],
    });
    assert.deepEqual(
      v.map((x) => x.id),
      ['dark-f1-en', 'light-f1.5-pt-br'],
    );
    assert.throws(() => expandMatrix({ fontScale: [9] }), /fontScale/);
    assert.throws(() => expandMatrix({ locale: ['english'] }), /locale/);
    assert.throws(() => expandMatrix({ appearance: ['sepia' as 'light'] }), /light or dark/);
  });
  it('knows right-to-left languages and builds stable ids', () => {
    for (const l of ['ar', 'he', 'fa', 'ar-SA', 'ur']) assert.ok(isRtl(l), l);
    for (const l of ['en', 'de', 'pt-BR']) assert.ok(!isRtl(l), l);
    assert.equal(variantId({ appearance: 'dark', fontScale: 1.3, locale: 'ar' }), 'dark-f1.3-ar');
  });
  it('config keeps the matrix block and a variant gets its own output folder and appearance', () => {
    const cfg = parseConfig(
      {
        original: { bundleId: 'a', scheme: 's' },
        native: { bundleId: 'b', app: 'x.app' },
        screens: [{ name: 'today', route: '/' }],
        matrix: { fontScale: [1, 2] },
      },
      '/tmp/proj',
    );
    assert.deepEqual(cfg.matrix, { fontScale: [1, 2] });
    const v = expandMatrix(cfg.matrix, cfg.appearance)[1];
    const vc = variantConfig(cfg, v);
    assert.equal(vc.outDir, path.join(cfg.outDir, 'variants', 'light-f2-en'));
    assert.equal(vc.appearance, 'light');
    assert.equal(cfg.outDir, vc.outDir.replace(/\/variants\/.*/, ''));
  });
});

describe('iOS device commands (pure, never run here)', () => {
  it('maps text-size multipliers to the nearest Dynamic Type category', () => {
    assert.equal(contentSizeFor(1), 'large');
    assert.equal(contentSizeFor(1.3), 'extra-extra-extra-large');
    assert.equal(contentSizeFor(2), 'accessibility-large');
    assert.equal(contentSizeFor(0.8), 'extra-small');
    assert.equal(contentSizeFor(4), 'accessibility-extra-extra-extra-large');
  });
  it('builds locale, appearance and size calls, and the undo calls', () => {
    const v = expandMatrix({ variants: [{ appearance: 'dark', fontScale: 1.3, locale: 'ar' }] })[0];
    assert.deepEqual(
      localeCalls('U', v).map((c) => c.args.join(' ')),
      ['spawn U defaults write -g AppleLanguages -array ar', 'spawn U defaults write -g AppleLocale ar_SA'],
    );
    const d = displayCalls('U', v);
    assert.deepEqual(
      d.calls.map((c) => c.args.join(' ')),
      ['ui U appearance dark', 'ui U content_size extra-extra-extra-large'],
    );
    assert.equal(d.contentSize, 'extra-extra-extra-large');
    const undo = restoreCalls('U').map((c) => c.args.join(' '));
    assert.ok(undo.includes('ui U content_size large') && undo.includes('ui U appearance light'));
    assert.equal(appleLocale('pt-BR'), 'pt_BR');
    assert.equal(appleLocale('en'), 'en_US');
  });
});

describe('Android device commands (pure, never run here)', () => {
  it('sets night mode, font_scale and a per-app language for both apps; restore clears the languages', () => {
    const v = expandMatrix({ variants: [{ appearance: 'dark', fontScale: 2, locale: 'ar' }] })[0];
    assert.deepEqual(variantCommands(v, ['com.o', 'com.n']), [
      'cmd uimode night yes',
      'settings put system font_scale 2',
      'cmd locale set-app-locales com.o --user 0 --locales ar',
      'cmd locale set-app-locales com.n --user 0 --locales ar',
    ]);
    assert.equal(restoreCommands(['com.o']).length, 1);
  });
});

const rec = (screen: string, status: string, ink: number): RunRecord =>
  ({
    screen,
    route: `/${screen}`,
    iteration: 1,
    at: 'x',
    status,
    reasons: status === 'pass' ? [] : ['ink match low'],
    pixel: { inkMatch: ink, largestClusterPx: 10 },
  }) as unknown as RunRecord;

describe('report grouped by variant', () => {
  const vs = expandMatrix(DEFAULT_MATRIX);
  const block = buildVariantsBlock([
    { variant: vs[0], fontCategory: 'large', records: [rec('today', 'pass', 99), rec('habit', 'pass', 99)] },
    {
      variant: vs[2],
      fontCategory: 'extra-extra-extra-large',
      records: [rec('today', 'fail', 80), rec('habit', 'pass', 98.9)],
    },
  ]);
  it('counts per variant and per cell, and the verdict is fail when any cell fails', () => {
    assert.equal(block.summary.variants, 2);
    assert.equal(block.summary.variantsPass, 1);
    assert.equal(block.summary.cellsPass, 3);
    assert.equal(block.summary.cells, 4);
    assert.equal(block.summary.verdict, 'fail');
    assert.deepEqual(block.axes.fontScale, [1, 1.3]);
    assert.equal(block.variants[1].fontCategory, 'extra-extra-extra-large');
  });
  it('prints the failing cells under their variant', () => {
    const t = formatVariants(block);
    assert.match(t, /FAIL light-f1.3-en .*extra-extra-extra-large/);
    assert.match(t, /fail\s+today\s+ink 80%/);
  });
  it('is valid inside a parity report', () => {
    const report = JSON.parse(
      fs.readFileSync(path.join(repo, 'examples/streakly-swiftui/parity/parity-report.v0.json'), 'utf8'),
    );
    report.variants = block;
    assert.deepEqual(validateParityReport(report), []);
  });
});
