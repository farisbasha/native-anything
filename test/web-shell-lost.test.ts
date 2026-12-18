import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { stateSet } from '../src/modes/app/state-set.js';

/**
 * A port state whose page is replaced by an error the application draws itself ("Application error: a client-side exception has
 * occurred") has elements, so the empty-tree rule of #650 counted it as loaded and a planted defect that crashed the page as caught.
 * The signal (note on #650): the port's page threw an uncaught exception the original's did not, AND it keeps none of the landmarks
 * and headings of the original's state (at least two). Both are needed: a guard or redirect defect shows another page without an
 * exception (a real catch), and a page can throw and still draw.
 */
const item = (role: string, kind: string, text: string, y: number, extra: Record<string, unknown> = {}) => ({
  id: `n${y}`,
  role,
  name: role === 'landmark' ? '' : text,
  text: role === 'landmark' ? '' : text,
  kind,
  rect: { x: 0, y, w: 300, h: 20 },
  depth: 1,
  interactive: false,
  style: {},
  ...extra,
});
const page = (items: unknown[]) => ({
  schema: 'rwa.element-tree.v0',
  source: 'web',
  viewport: { w: 384, h: 600, scale: 1 },
  items,
});
const shell = [
  item('landmark', 'nav', '', 0),
  item('heading', 'h1', 'conduit', 20),
  item('text', 'p', 'A place to share your knowledge.', 40),
  item('heading', 'h2', 'Global Feed', 60),
  item('landmark', 'footer', '', 500),
];

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-shell-'));
const THROWN = ["TypeError: Cannot read properties of undefined (reading 'map')"];
const side = (name: string, tree: unknown, exceptions?: string[]) => {
  const d = path.join(root, name);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'home.tree.json'), JSON.stringify(tree));
  if (exceptions)
    fs.writeFileSync(
      path.join(d, 'home.page.json'),
      JSON.stringify({
        schema: 'rwa.web-page.v0',
        address: '/',
        messages: exceptions.map((text) => ({ kind: 'exception', text })),
        dialogs: [],
      }),
    );
  return d;
};
const judge = (
  orig: unknown,
  port: unknown,
  portThrew: string[] | undefined = THROWN,
  origThrew: string[] | undefined = [],
) =>
  stateSet({
    refDir: side(`o${Math.random()}`, orig, origThrew),
    candDir: side(`p${Math.random()}`, port, portThrew),
    ext: '.tree.json',
    expected: ['home'],
  }).missing.get('home');

describe('web states: a page the application replaced with its own error did not load', () => {
  it("a port state with none of the original state's landmarks and headings is not judged", () => {
    const err = page([
      item(
        'heading',
        'h2',
        'Application error: a client-side exception has occurred (see the browser console).',
        20,
      ),
    ]);
    const gone = judge(page(shell), err);
    assert.ok(gone, 'not judged');
    assert.match(
      gone.join(' '),
      /the port .*did not load, it threw an exception and shows none of the 4 landmarks and headings/,
    );
  });

  it('a wrong page without a new exception is judged (a guard or redirect defect is a real difference)', () => {
    const signIn = page([
      item('landmark', 'nav', '', 0),
      item('heading', 'h1', 'Sign in', 20),
      item('text', 'p', 'Email', 40),
    ]);
    assert.equal(judge(page(shell), signIn, []), undefined);
    // no console record at all: nothing says the page threw
    assert.equal(judge(page(shell), signIn, undefined, undefined), undefined);
    // the same exception on both sides is the application's, not the defect's
    const err = page([item('heading', 'h2', 'Application error', 20)]);
    assert.equal(judge(page(shell), err, THROWN, THROWN), undefined);
  });

  it('a loaded port state that lost one heading is still judged', () => {
    assert.equal(judge(page(shell), page(shell.filter((i) => i.text !== 'Global Feed'))), undefined);
    // the defect changed the page's text, the shell is there
    const changed = shell.map((i) =>
      i.text === 'Global Feed' ? { ...i, text: 'Global Feeds', name: 'Global Feeds' } : i,
    );
    assert.equal(judge(page(shell), page(changed)), undefined);
  });

  it('keeps the earlier rule when the original state has fewer than two landmarks and headings', () => {
    const bare = page([item('heading', 'h1', 'Sign in', 20), item('text', 'p', 'Welcome', 40)]);
    assert.equal(judge(bare, page([item('text', 'p', 'Something went wrong', 20)])), undefined);
  });

  it('reads only what is shown: hidden landmarks and headings of the original are not its shell', () => {
    const hiddenShell = page([
      item('heading', 'h1', 'Skip to content', 0, { visuallyHidden: true }),
      item('landmark', 'nav', '', 10, { hidden: true }),
      item('heading', 'h2', 'Feed', 30),
    ]);
    assert.equal(judge(hiddenShell, page([item('text', 'p', 'Oops', 20)])), undefined);
  });

  it('never applies to the original side or to non-web trees', () => {
    assert.equal(judge(page([item('text', 'p', 'Oops', 20)]), page(shell)), undefined);
    const native = { ...page(shell), source: 'ios' };
    assert.equal(judge(native, { ...page([item('text', 'p', 'Oops', 20)]), source: 'ios' }), undefined);
  });
});
