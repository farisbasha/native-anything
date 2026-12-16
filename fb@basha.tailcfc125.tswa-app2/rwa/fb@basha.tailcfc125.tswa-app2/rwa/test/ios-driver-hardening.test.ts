import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { withRetries } from '../src/core/util/retry.js';
import { hierarchy, parseHierarchy } from '../src/modes/app/drivers/ios/maestro.js';
import { parseAppRunning } from '../src/modes/app/drivers/ios/simctl.js';

const ok = (stdout: string, code = 0, stderr = '') => ({ code, stdout, stderr, ms: 1 });

describe('withRetries', () => {
  it('returns the first success and waits with linear backoff between failures', async () => {
    const waits: number[] = [];
    let n = 0;
    const r = await withRetries(
      async () => {
        n++;
        if (n < 3) throw new Error('boom');
        return 'fine';
      },
      { attempts: 3, backoffMs: 10, wait: async (ms) => void waits.push(ms) },
    );
    assert.equal(r, 'fine');
    assert.deepEqual(waits, [10, 20]);
  });

  it('throws the last error with the attempt count', async () => {
    await assert.rejects(
      withRetries(async () => Promise.reject(new Error('nope')), {
        attempts: 2,
        backoffMs: 1,
        wait: async () => {},
      }),
      /nope \(after 2 attempts\)/,
    );
  });
});

describe('maestro hierarchy', () => {
  it('parses JSON after progress lines and reports stderr on failure', () => {
    assert.deepEqual(parseHierarchy(0, 'Running...\n{"a":1}', ''), { a: 1 });
    assert.throws(
      () => parseHierarchy(1, '', 'Unable to launch XCTest runner: timeout'),
      /exit 1\): Unable to launch XCTest runner: timeout/,
    );
  });

  it('retries a failing hierarchy read up to 3 times and succeeds on the third', async () => {
    let calls = 0;
    const exec = async () => {
      calls++;
      return calls < 3 ? ok('', 1, 'driver did not start') : ok('{"axElement":{}}');
    };
    const h = await hierarchy('UDID', exec as never, { backoffMs: 1, wait: async () => {} });
    assert.equal(calls, 3);
    assert.deepEqual(h, { axElement: {} });
  });

  it('gives a clear error with Maestro stderr after 3 failures', async () => {
    let calls = 0;
    const exec = async () => {
      calls++;
      return ok('', 1, 'real maestro error');
    };
    await assert.rejects(
      hierarchy('UDID', exec as never, { backoffMs: 1, wait: async () => {} }),
      /real maestro error.*after 3 attempts/s,
    );
    assert.equal(calls, 3);
  });
});

describe('app in foreground detection', () => {
  const list = [
    'PID\tStatus\tLabel',
    '123\t0\tUIKitApplication:dev.x.app[0x1a2b][rb-legacy]',
    '-\t0\tUIKitApplication:dev.x.other[0x1][rb-legacy]',
    '77\t0\tcom.apple.SpringBoard',
  ].join('\n');

  it('is true only for a live process of that bundle id', () => {
    assert.equal(parseAppRunning(list, 'dev.x.app'), true);
    assert.equal(parseAppRunning(list, 'dev.x.other'), false);
    assert.equal(parseAppRunning(list, 'dev.x.missing'), false);
    assert.equal(parseAppRunning('', 'dev.x.app'), false);
  });
});
