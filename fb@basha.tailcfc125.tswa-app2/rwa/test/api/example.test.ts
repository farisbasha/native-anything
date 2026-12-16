import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { validateParityReport } from '../../src/core/schema/validate.js';
import { parseApiConfig } from '../../src/modes/api/config.js';

const dir = path.resolve(import.meta.dirname, '../../../examples/api-realworld');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

describe('examples/api-realworld', () => {
  for (const pair of ['gin-vs-express', 'gin-vs-flask']) {
    it(`${pair}: committed report is valid v0, boundary api, noise measured`, () => {
      const r = read(`results/${pair}/parity-report.v0.json`);
      assert.deepEqual(validateParityReport(r), []);
      assert.equal(r.mode, 'api');
      assert.equal(r.noiseFloor.status, 'measured');
      assert.equal(r.summary.verdict, 'fail');
      assert.ok(r.boundary.excludes.length > 3);
      assert.ok(fs.existsSync(path.join(dir, `results/${pair}/report.html`)));
    });
    it(`${pair}: config parses`, () => {
      const cfg = parseApiConfig(read(`${pair}.api.json`), dir, { RIG_DIR: '/r', SPEC_DIR: '/s' });
      assert.equal(cfg.corpus[0].kind, 'bruno');
      assert.ok(cfg.db && Object.keys(cfg.db.logical).length === 6);
    });
    it(`${pair}: findings carry fix hints and no credentials`, () => {
      const raw = fs.readFileSync(path.join(dir, `results/${pair}/findings.json`), 'utf8');
      const a = JSON.parse(raw);
      assert.ok(a.findings.length > 100);
      assert.ok(a.findings.every((f: { fixHint: string }) => f.fixHint.length > 10));
      assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./.test(raw), 'no JWTs');
      assert.ok(!raw.includes('/home/'));
    });
  }
});
