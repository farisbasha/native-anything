import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { import{{pascal}} } from '../../src/modes/api/corpus/{{id}}.js';

describe('{{id}} importer', () => {
  it('reads the golden sample', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-{{id}}-'));
    const f = path.join(dir, 'sample.txt');
    fs.writeFileSync(f, 'GET /users\nPOST /users\n');
    // TODO(adapter): use a committed golden fixture in test/fixtures/api/{{id}}/ and compare the whole CorpusRequest[]
    const r = import{{pascal}}(f);
    assert.deepEqual(
      r.requests.map((q) => `${q.method} ${q.path}`),
      ['GET /users', 'POST /users'],
    );
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
