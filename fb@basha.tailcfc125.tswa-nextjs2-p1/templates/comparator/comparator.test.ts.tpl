import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runConformance } from '../src/modes/app/comparators/kit.js';
import { {{camel}}Kit, load{{pascal}}Inputs } from '../src/modes/app/{{id}}/kit.js';

describe('{{id}} comparator', () => {
  const kit = {{camel}}Kit(load{{pascal}}Inputs('examples/streakly-swiftui/trust'));
  const result = runConformance(kit);

  it('passes every clean recorded input', () => assert.equal(result.summary.cleanFalseAlarms, 0));
  it('raises no false alarm on a benign probe', () => assert.equal(result.summary.falseAlarms, 0));
  it('catches every planted defect it can be applied to', () => assert.deepEqual(result.summary.missedIds, []));
});
