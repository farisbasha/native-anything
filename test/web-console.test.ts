import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { consoleReport } from '../src/modes/app/web-console.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-console-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const side = (messages?: { kind: string; text: string }[]) => {
  const dir = path.join(tmp, String(n++));
  fs.mkdirSync(dir);
  if (messages)
    fs.writeFileSync(
      path.join(dir, 'home.page.json'),
      JSON.stringify({ schema: 'rwa.web-page.v0', address: '/', messages }),
    );
  return dir;
};

describe('console check of a web pair', () => {
  it('passes when the port reports nothing the original does not', () => {
    const same = [{ kind: 'console-error', text: 'deprecated prop' }];
    const r = consoleReport(side(same), [side(same), side([])], ['home']).states.home;
    assert.deepEqual(r, { verdict: 'pass', reasons: [], shared: 1 });
  });

  it('fails a production hydration error, in whichever capture of the port it shows', () => {
    const bad = side([
      {
        kind: 'exception',
        text: 'Error: Minified React error #418; visit https://react.dev/errors/418\n  at x',
      },
    ]);
    const r = consoleReport(side([]), [side([]), bad], ['home']).states.home;
    assert.equal(r.verdict, 'fail');
    assert.match(r.reasons[0], /^hydration error: Error: Minified React error #418/);
  });

  it('fails a new console error and a missing log, never skips them', () => {
    const r = consoleReport(side([]), [side([{ kind: 'console-error', text: 'x is undefined' }])], ['home']);
    assert.deepEqual(r.states.home.reasons, ['console error: x is undefined']);
    assert.equal(consoleReport(side([]), [side()], ['home']).states.home.verdict, 'fail');
    assert.equal(consoleReport(side(), [side([])], ['home']).states.home.verdict, 'fail');
  });
});
