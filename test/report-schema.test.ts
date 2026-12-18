import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { type BoardJson, boardToParityReport } from '../src/core/report/parity-report.js';
import { validateAgainst, validateParityReport } from '../src/core/schema/validate.js';
import { TEXT_BOX_REASON } from '../src/core/waivers/builtin.js';

const OLD_TEXT_BOX_REASON =
  'React Native reports a stretched text box, SwiftUI the glyph box, so widths differ by design; counted separately as textBox.';

const repo = path.resolve(import.meta.dirname, '../..');
const example = path.join(repo, 'examples/streakly-swiftui/proof');
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

describe('parity report v0', () => {
  it('the committed Streakly report is valid', () => {
    assert.deepEqual(validateParityReport(read(path.join(example, 'proof-report.v0.json'))), []);
  });

  it('the committed report is what the adapter makes from board.json', () => {
    const committed = read(path.join(example, 'proof-report.v0.json'));
    const fresh = boardToParityReport(read(path.join(example, 'board.json')) as BoardJson, {
      toolVersion: committed.tool.version,
      environment: committed.environment.tools,
      direction: { from: 'react-native-expo', to: 'swiftui' },
      config: { device: 'iPhone 16', appearance: 'light', screens: [] },
    });
    // The committed report predates the plain-words rename and is kept byte for byte; only the schema id and the
    // command named in the noise-floor note differ from what the adapter writes today, and the text-box rule's reason
    // now names Compose and Flutter too.
    const old = ['par', 'ity'].join('');
    const kept = JSON.parse(
      JSON.stringify(committed)
        .replace(`rewrite-anything/${old}-report@0`, 'rewrite-anything/proof-report@0')
        .replace(`rwa ${old} --noise-floor`, 'rwa prove --noise-floor')
        .replace(OLD_TEXT_BOX_REASON, TEXT_BOX_REASON),
    );
    assert.deepEqual(fresh, kept);
  });

  it('a config with textBoxRule false lists no text-box waiver', () => {
    const board = read(path.join(example, 'board.json')) as BoardJson;
    const r = boardToParityReport(board, {
      toolVersion: '0.0.0',
      config: { device: 'x', appearance: 'light', screens: [], textBoxRule: false },
    }) as { waivers: { id: string }[]; results: { waivers?: string[] }[] };
    assert.equal(r.waivers.filter((w) => w.id === 'text-box-rule').length, 0);
    assert.ok(r.results.every((x) => !(x.waivers ?? []).includes('text-box-rule')));
  });

  it('the raw legacy board.json is NOT a valid report', () => {
    assert.ok(validateParityReport(read(path.join(example, 'board.json'))).length > 0);
  });

  const good = () => read(path.join(example, 'proof-report.v0.json'));

  it('rejects a missing required section', () => {
    const r = good();
    delete r.noiseFloor;
    assert.ok(validateParityReport(r).some((e) => e.includes('"noiseFloor"')));
  });

  it('rejects a wrong schema id, unknown status and unknown property', () => {
    const r = good();
    r.schema = 'rewrite-anything/parity-report@1';
    r.results[0].status = 'great';
    r.extra = 1;
    const errs = validateParityReport(r);
    assert.ok(errs.some((e) => e.includes('$.schema')));
    assert.ok(errs.some((e) => e.includes('results[0].status')));
    assert.ok(errs.some((e) => e.includes('unknown property "extra"')));
  });

  it('rejects inconsistent summary and verdict', () => {
    const r = good();
    r.results[0].status = 'fail';
    const errs = validateParityReport(r);
    assert.ok(errs.some((e) => e.includes('summary.pass')));
    assert.ok(errs.some((e) => e.includes('summary.verdict')));
  });

  it('rejects results outside the corpus, duplicates and undeclared waivers', () => {
    const r = good();
    r.results[1].id = r.results[0].id;
    r.results[0].waivers = ['nope'];
    const errs = validateParityReport(r);
    assert.ok(errs.some((e) => e.includes('duplicate result')));
    assert.ok(errs.some((e) => e.includes('waiver "nope"')));
    assert.ok(errs.some((e) => e.includes('has no result')));
  });

  it('rejects a wrong corpus count', () => {
    const r = good();
    r.corpus.count = 99;
    assert.ok(validateParityReport(r).some((e) => e.includes('corpus.count')));
  });

  it('rejects an out-of-range noise floor', () => {
    const r = good();
    r.noiseFloor = { status: 'measured', worstInkMatch: 120 };
    assert.ok(validateParityReport(r).some((e) => e.includes('above 100')));
  });

  it('adapter reports the noise floor as not measured and lists the text-box waiver', () => {
    const r = good();
    assert.equal(r.noiseFloor.status, 'not-measured');
    assert.ok(r.waivers.some((w: { id: string }) => w.id === 'text-box-rule'));
  });
});

describe('mini JSON Schema validator', () => {
  const schema = {
    type: 'object',
    required: ['a'],
    additionalProperties: false,
    properties: {
      a: { type: 'integer', minimum: 1 },
      b: { type: 'array', items: { enum: ['x', 'y'] } },
      c: { $ref: '#/$defs/c' },
    },
    $defs: { c: { type: ['string', 'null'] } },
  };
  it('accepts and rejects', () => {
    assert.deepEqual(validateAgainst({ a: 1, b: ['x'], c: null }, schema), []);
    assert.equal(validateAgainst({ a: 0 }, schema).length, 1);
    assert.equal(validateAgainst({ a: 1.5 }, schema).length, 1);
    assert.equal(validateAgainst({ a: 1, b: ['z'] }, schema).length, 1);
    assert.equal(validateAgainst({ a: 1, c: 3 }, schema).length, 1);
    assert.equal(validateAgainst({ a: 1, d: 1 }, schema).length, 1);
    assert.equal(validateAgainst([], schema).length > 0, true);
  });
});

describe('report convert: a config with no flat colours', () => {
  it('writes an empty flats list (not "auto") and says the flats were detected per screen', () => {
    const board: BoardJson = {
      title: 'auto flats',
      thresholds: {
        inkMatch: 98.5,
        framePt: 2,
        maxClusterPx: 150,
        closeInkMatch: 96.5,
        closeFrameShare: 0.8,
      },
      flats: 'auto',
      generated: '2026-12-17 08:00',
      screens: [{ screen: 'list', route: '/', status: 'pass', iterations: 1, ink: 100, frames: null }],
    };
    const r = boardToParityReport(board, {
      toolVersion: '0.0.0',
      direction: { from: 'android-views', to: 'jetpack-compose' },
      config: { device: 'emulator-5554', appearance: 'light', screens: [] },
    }) as { comparator: { flats: unknown; description: string } };
    assert.deepEqual(r.comparator.flats, []);
    assert.match(r.comparator.description, /detected per screen/);
    assert.deepEqual(validateParityReport(r as never), []);
  });
});
