import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

// scripts/web-proof/mutants-lib.sh `worst`: one verdict for a check over several viewports. `blank` (the port's page did not
// render, #696) must survive it: it was dropped to `pass`, so a defect that blanked every nested page scored missed (cra-to-vite
// relative-base, run 50400053056, debugged in run 50413918076).
const lib = path.resolve(import.meta.dirname, '../../scripts/web-proof/mutants-lib.sh');
const worst = (...v: string[]) =>
  spawnSync('bash', ['-c', `. "${lib}"; worst ${v.join(' ')}`], { encoding: 'utf8' }).stdout.trim();

describe('web mutants: the worst verdict over viewports', () => {
  it('orders fail, error, blank, pass', () => {
    assert.equal(worst('pass', 'pass'), 'pass');
    assert.equal(worst('blank', 'pass'), 'blank');
    assert.equal(worst('pass', 'blank'), 'blank');
    assert.equal(worst('blank', 'error'), 'error');
    assert.equal(worst('blank', 'fail'), 'fail');
    assert.equal(worst('error', 'fail'), 'fail');
  });
});
