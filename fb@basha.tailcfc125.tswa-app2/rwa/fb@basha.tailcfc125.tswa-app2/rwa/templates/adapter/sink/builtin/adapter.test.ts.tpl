import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { {{camel}}SinkType } from '../../src/modes/api/sinks/{{id}}.js';
import type { ApiConfig } from '../../src/modes/api/types.js';

describe('{{id}} sink', () => {
  it('creates nothing unless configured, and drains what it caught exactly once', async () => {
    assert.deepEqual({{camel}}SinkType.create({ sinks: { settleMs: 0 } } as ApiConfig), []);
    const [sink] = {{camel}}SinkType.create({ sinks: { settleMs: 0, extra: { '{{id}}': {} } } } as ApiConfig);
    await sink.start('127.0.0.1');
    // TODO(adapter): make the side effect happen, then assert on the events
    assert.deepEqual(await sink.drain(), []);
    await sink.stop();
  });
});
