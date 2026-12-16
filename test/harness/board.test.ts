import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { boardData, renderBoardHtml, renderBoardMd } from '../../src/core/harness/board.js';
import { appendEvent } from '../../src/core/harness/journal.js';
import { deriveState, loadContext } from '../../src/core/harness/state.js';
import { makeProject, passSetup, recordRun } from './project.js';

// Snapshots of both board outputs. Regenerate after a deliberate change:
//   UPDATE_BOARD=1 node --test dist/test/harness/board.test.js && commit test/expected/harness-board.*
const expected = path.resolve(import.meta.dirname, '../../../test/expected');

/** Hashes and times differ per run; the snapshot keeps the shape. */
const stable = (s: string) =>
  s
    .replace(/sha256:[0-9a-f]+/g, 'sha256:HASH')
    .replace(/\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?Z?)?/g, 'TIME');

function board() {
  const p = makeProject();
  passSetup(p.root);
  recordRun(p.root, 'a', 'pass', '0001', { out_of_scope_changes: ['src/other.ts'] });
  appendEvent(p.root, 'waiver-proposed', {
    id: 'W-001',
    unit: 'a',
    finding: 'F-1',
    item: 'a/list',
    summary: 'header date differs',
    reason: 'the Date header is set by the proxy in production, not by the app',
  });
  appendEvent(p.root, 'unit-blocked', {
    unit: 'b',
    reason: 'needs the payment sandbox, which has no test keys',
  });
  const ctx = loadContext(p.root);
  const b = boardData(ctx, deriveState(ctx));
  return { p, md: stable(renderBoardMd(b)), html: stable(renderBoardHtml(b)) };
}

function snapshot(name: string, text: string) {
  const f = path.join(expected, name);
  if (process.env.UPDATE_BOARD === '1') fs.writeFileSync(f, text);
  assert.equal(
    text,
    fs.readFileSync(f, 'utf8'),
    `${name} changed; see the comment at the top of board.test.ts`,
  );
}

describe('progress board (rwa status --md / --html)', () => {
  it('BOARD.md: phases with gates, units, waivers, blocked, out-of-scope changes', () => {
    const { p, md } = board();
    assert.match(md, /\[x\] G6 judge config locked/);
    assert.match(md, /\| a \| passed \|/);
    assert.match(md, /b: needs the payment sandbox/);
    assert.match(md, /W-001 \(a\) pending, waiting for a person/);
    assert.match(md, /a: src\/other.ts/);
    snapshot('harness-board.md.txt', md);
    p.done();
  });

  it('BOARD.html: the same, as one page with no network requests', () => {
    const { p, html } = board();
    assert.doesNotMatch(html, /<script|<link|<img|<iframe|src=|href=|url\(|@import/i);
    assert.match(html, /<span class="pill bad">blocked<\/span>/);
    snapshot('harness-board.html.txt', html);
    p.done();
  });
});
