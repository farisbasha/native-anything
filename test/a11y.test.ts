import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { validateParityReport } from '../src/core/schema/validate.js';
import { createImage, fillRect } from '../src/core/util/png.js';
import { compareA11y } from '../src/modes/app/a11y/compare.js';
import { contrastRatio, sampleColors } from '../src/modes/app/a11y/contrast.js';
import { maestroToTree } from '../src/modes/app/a11y/extract.js';
import { buildA11yBlock, readIosScreens } from '../src/modes/app/a11y/report.js';
import { type ElementTree, TREE_SCHEMA, type TreeItem } from '../src/modes/app/structural/types.js';

const repo = path.resolve(import.meta.dirname, '../..');
const trust = path.join(repo, 'examples/streakly-swiftui/trust');

const item = (id: string, name: string, over: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'button',
  name,
  text: '',
  rect: { x: 10, y: 100 + Number(id.slice(1)) * 60, w: 100, h: 50 },
  depth: 1,
  interactive: true,
  ...over,
});
const tree = (items: TreeItem[], source = 'android-uiautomator'): ElementTree => ({
  schema: TREE_SCHEMA,
  source,
  viewport: { w: 360, h: 800, scale: 2 },
  contentTop: 24,
  contentBottom: 780,
  items,
});

describe('a11y comparator rules', () => {
  const ref = () =>
    tree([
      item('n0', 'Save'),
      item('n1', 'Cancel'),
      item('n2', 'Title', { role: 'heading', interactive: false }),
    ]);
  it('passes an identical pair', () => {
    const r = compareA11y({ ref: ref(), cand: ref() });
    assert.equal(r.verdict, 'pass');
    assert.deepEqual(r.findings, []);
  });
  it('fails a missing label with a fix hint, and tells a renamed one apart', () => {
    const missing = ref();
    missing.items.splice(0, 1);
    const r = compareA11y({ ref: ref(), cand: missing });
    assert.equal(r.findings[0].rule, 'label-missing');
    assert.match(r.findings[0].hint, /accessible label/);
    const renamed = ref();
    renamed.items[0].name = 'Done';
    assert.equal(compareA11y({ ref: ref(), cand: renamed }).findings[0].rule, 'label-changed');
  });
  it('flags a lost heading and a control exposed as text', () => {
    const c = ref();
    c.items[2].role = 'text';
    c.items[1].role = 'text';
    c.items[1].interactive = false;
    const rules = compareA11y({ ref: ref(), cand: c }).findings.map((f) => f.rule);
    assert.ok(rules.includes('heading-lost') && rules.includes('role-mismatch'));
  });
  it('splits small hit targets into regression and inherited', () => {
    const small = (t: ElementTree) => {
      t.items[0].rect = { x: 10, y: 100, w: 30, h: 30 };
      return t;
    };
    const reg = compareA11y({ ref: ref(), cand: small(ref()) });
    assert.equal(reg.verdict, 'fail');
    assert.equal(reg.findings[0].scope, 'regression');
    const inh = compareA11y({ ref: small(ref()), cand: small(ref()) });
    assert.equal(inh.verdict, 'pass');
    assert.equal(inh.findings[0].scope, 'inherited');
  });
  it('uses 44 pt on iOS-like trees and 48 dp on Android', () => {
    const t = (source: string) => {
      const x = tree([item('n0', 'Go', { rect: { x: 0, y: 100, w: 46, h: 46 } })], source);
      return x;
    };
    assert.equal(compareA11y({ ref: t('web'), cand: t('web') }).findings.length, 0);
    assert.equal(
      compareA11y({ ref: t('android-uiautomator'), cand: t('android-uiautomator') }).findings[0].scope,
      'inherited',
    );
  });
  it('skips what a tree cannot observe, with the reason', () => {
    const c = ref();
    c.capabilities = { roles: false, interactivity: false, hints: false };
    const r = compareA11y({ ref: c, cand: JSON.parse(JSON.stringify(c)) });
    assert.deepEqual(r.skipped?.map((s) => s.rule).sort(), [
      'contrast',
      'hint-missing',
      'hit-target',
      'role-mismatch',
      'unlabeled-control',
    ]);
  });
  it('compares hints and states', () => {
    const a = ref();
    a.items[0].hint = 'Saves the habit';
    a.items[1].selected = true;
    const c = JSON.parse(JSON.stringify(a)) as ElementTree;
    c.items[0].hint = undefined;
    c.items[1].selected = undefined;
    const rules = compareA11y({ ref: a, cand: c }).findings.map((f) => f.rule);
    assert.ok(rules.includes('hint-missing') && rules.includes('state-mismatch'));
  });
  it('reports tree order only where the port breaks reading order the original keeps', () => {
    const c = ref();
    [c.items[0], c.items[1]] = [c.items[1], c.items[0]];
    assert.ok(compareA11y({ ref: ref(), cand: c }).findings.some((f) => f.rule === 'tree-order'));
    // the original is as out of order as the port: not a regression
    const r2 = ref();
    [r2.items[0], r2.items[1]] = [r2.items[1], r2.items[0]];
    assert.equal(compareA11y({ ref: r2, cand: JSON.parse(JSON.stringify(r2)) }).findings.length, 0);
  });
});

describe('contrast from pixels', () => {
  it('ratio of black on white is 21 and sampling finds text and background', () => {
    assert.equal(Math.round(contrastRatio([0, 0, 0], [255, 255, 255])), 21);
    const img = createImage(60, 30, [255, 255, 255]);
    fillRect(img, 10, 10, 30, 8, [20, 20, 20]);
    const s = sampleColors(img, { x: 0, y: 0, w: 60, h: 30 }, 1);
    assert.deepEqual(s?.bg, [255, 255, 255]);
    assert.deepEqual(s?.fg, [20, 20, 20]);
    assert.equal(sampleColors(createImage(60, 30), { x: 0, y: 0, w: 60, h: 30 }, 1), null);
  });
});

describe('recorded Streakly captures', () => {
  const screens = readIosScreens(trust, { statusBarPt: 62, homeIndicatorPt: 34, scale: 3 });
  it('reads all five screens and drops system chrome', () => {
    assert.equal(screens.length, 5);
    for (const s of screens)
      assert.ok(!s.input.cand.items.some((i) => /battery|Wi-Fi|Mobile Service/.test(i.name)));
  });
  it('the shipped port has no accessibility regression against the original', () => {
    const b = buildA11yBlock(screens);
    assert.equal(b.summary.verdict, 'pass');
    assert.equal(b.summary.regressions, 0);
    assert.ok(b.summary.inherited > 0, 'the original has low-contrast text the port inherits');
  });
  it('the report block validates inside a parity report', () => {
    const report = JSON.parse(
      fs.readFileSync(path.join(repo, 'examples/streakly-swiftui/parity/parity-report.v0.json'), 'utf8'),
    );
    report.a11y = buildA11yBlock(screens);
    assert.deepEqual(validateParityReport(report), []);
  });
  it('maestro trees declare what they cannot see', () => {
    const t = maestroToTree(
      { attributes: { bounds: '[0,0][393,852]' }, children: [] },
      { statusBarPt: 62, homeIndicatorPt: 34 },
    );
    assert.equal(t.capabilities?.roles, false);
    assert.equal(t.capabilities?.interactivity, false);
  });
});
