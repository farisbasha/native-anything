import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { walkHostTree } from '../packs/react-web-to-expo/snippets/rwa-rn-tree.js';
import { type RnDump, rnTreeToTree } from '../src/modes/app/structural/adapters/rn-tree.js';
import { compareTrees } from '../src/modes/app/structural/compare.js';
import type {
  ElementTree,
  ItemLook,
  LookRun,
  LookSurface,
  Rect,
  TreeItem,
} from '../src/modes/app/structural/types.js';

/** The declared look: what a port can get wrong without moving anything. A web tree against an in-app React Native tree. */
const fr = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const run = (text: string, over: Partial<LookRun> = {}): LookRun => ({
  text,
  fg: '#111111',
  fontSize: 16,
  fontWeight: 400,
  ...over,
});
const card: LookSurface = {
  rect: fr(16, 40, 352, 100),
  bg: '#eeeeee',
  radius: 8,
  borders: { t: [1, '#cccccc'], r: [1, '#cccccc'], b: [1, '#cccccc'], l: [1, '#cccccc'] },
};
let n = 0;
const item = (over: Partial<TreeItem>): TreeItem => ({
  id: `n${n++}`,
  role: 'text',
  name: '',
  text: '',
  rect: fr(0, 0, 1, 1),
  depth: 1,
  interactive: false,
  ...over,
});
const text = (t: string, rect: Rect, look: ItemLook = {}): TreeItem =>
  item({
    text: t,
    rect,
    textRect: rect,
    look: { bg: '#ffffff', runs: [run(t)], lines: 1, align: 'left', ...look },
  });

interface Parts {
  title: LookRun;
  titleLook: ItemLook;
  button: ItemLook;
  buttonItem: Partial<TreeItem>;
  field: ItemLook;
  box: Partial<TreeItem>;
}
/** One screen: a title on a card, a button, a field and a checkbox. */
function screen(source: 'web' | 'rn-tree', p: Partial<Parts> = {}): ElementTree {
  const web = source === 'web';
  return {
    schema: 'rwa.element-tree.v0',
    source,
    viewport: { w: 384, h: 800, scale: 2 },
    contentTop: 0,
    contentBottom: 800,
    capabilities: { textBox: 'lines', look: true, ...(web ? {} : { boxes: false }) },
    items: [
      text('Title', fr(30, 60, 50, 20), {
        surface: card,
        bg: '#eeeeee',
        runs: [p.title ?? run('Title', { fontWeight: 700 })],
        ...p.titleLook,
      }),
      item({
        role: 'button',
        name: 'Save',
        interactive: true,
        rect: fr(16, 200, 352, 48),
        look: {
          bg: '#0000ff',
          surface: { rect: fr(16, 200, 352, 48), bg: '#0000ff', radius: 6, borders: {} },
          runs: [run('Save', { fg: '#ffffff', fontWeight: 600 })],
          textRect: fr(170, 212, 40, 24),
          ...p.button,
        },
        ...p.buttonItem,
      }),
      item({
        role: 'textbox',
        name: 'Email',
        interactive: true,
        rect: fr(16, 300, 352, 40),
        look: {
          bg: '#ffffff',
          value: '',
          align: 'left',
          placeholder: { text: 'you@example.com', color: '#999999' },
          runs: [run('')],
          ...p.field,
        },
      }),
      item({
        role: 'checkbox',
        name: 'Agree',
        interactive: true,
        rect: fr(16, 400, 20, 20),
        look: { bg: '#ffffff' },
        ...p.box,
      }),
    ],
  };
}
const judge = (port: Partial<Parts>, original: Partial<Parts> = {}) =>
  compareTrees(screen('web', original), screen('rn-tree', port)).findings.map(
    (f) => `${f.kind}: ${f.message}`,
  );
const only = (found: string[], re: RegExp) => {
  assert.equal(found.length, 1, found.join('\n'));
  assert.match(found[0], re);
};

describe('declared look, web original against native port', () => {
  it('an equal screen has no finding', () => assert.deepEqual(judge({}), []));

  const bold = { fontWeight: 700 };
  const texts: [string, Partial<Parts>, RegExp][] = [
    ['weight', { title: run('Title') }, /style: "Title": weight 400 in the port, 700/],
    ['weight 600 against 700', { title: run('Title', { fontWeight: 600 }) }, /weight 600 in the port, 700/],
    [
      'font size',
      { title: run('Title', { ...bold, fontSize: 15 }) },
      /type-scale: .*font size 15 in the port, 16/,
    ],
    ['colour', { title: run('Title', { ...bold, fg: '#2b2b2b' }) }, /color: .*#2b2b2b in the port, #111111/],
    ['italic', { title: run('Title', { ...bold, italic: true }) }, /italic in the port, upright/],
    [
      'underline',
      { title: run('Title', { ...bold, decoration: 'underline' }) },
      /decoration underline in the port, none/,
    ],
    [
      'text transform',
      { title: run('Title', { ...bold, transform: 'uppercase' }) },
      /textTransform uppercase/,
    ],
    [
      'letter spacing',
      { title: run('Title', { ...bold, spacing: 1.2 }) },
      /letter spacing 1.2 in the port, 0/,
    ],
    [
      'background of the run',
      { title: run('Title', { ...bold, bg: '#ffff00' }) },
      /background: .*on #ffff00 in the port/,
    ],
    [
      'alignment of wrapped lines',
      { titleLook: { align: 'center', lines: 2 } },
      /lines aligned center in the port, left/,
    ],
    [
      'no card behind it',
      { titleLook: { surface: undefined } },
      /background: the box behind "Title".*not painted in the port/,
    ],
    [
      'colour of the card',
      { titleLook: { surface: { ...card, bg: '#dddddd' } } },
      /is #dddddd in the port, #eeeeee/,
    ],
    [
      'corners of the card',
      { titleLook: { surface: { ...card, radius: 0 } } },
      /corners of 0 dp in the port, 8/,
    ],
    [
      'border of the card',
      { titleLook: { surface: { ...card, borders: {} } } },
      /border is none in the port, 1 dp #cccccc/,
    ],
    [
      'one border of the card',
      { titleLook: { surface: { ...card, borders: { ...card.borders, l: [4, '#00aa00'] } } } },
      /left border is 4 dp #00aa00 in the port/,
    ],
    [
      'size of the card',
      { titleLook: { surface: { ...card, rect: fr(16, 40, 352, 80) } } },
      /size: .*352x80 dp in the port/,
    ],
    [
      'label weight of a button',
      { button: { runs: [run('Save', { fg: '#ffffff' })] } },
      /"Save" on button "Save": weight 400/,
    ],
    [
      'label colour of a button',
      { button: { runs: [run('Save', { fontWeight: 600 })] } },
      /color: "Save" on button "Save"/,
    ],
    [
      'place of a button label',
      { button: { textRect: fr(28, 212, 40, 24) } },
      /position: "Save" on button "Save" is at \(28, 212\)/,
    ],
    ['missing button label', { button: { runs: [] } }, /missing: text "Save" on button "Save"/],
    [
      'other button label, same name',
      { button: { runs: [run('Send', { fg: '#ffffff', fontWeight: 600 })] } },
      /(missing|extra|text): /,
    ],
    [
      'placeholder text',
      { field: { placeholder: undefined } },
      /field "Email" shows nothing in the port, "you@example.com"/,
    ],
    [
      'placeholder colour',
      { field: { placeholder: { text: 'you@example.com', color: '#555555' } } },
      /placeholder colour #555555/,
    ],
    [
      'undeclared placeholder colour',
      { field: { placeholder: { text: 'you@example.com' } } },
      /declares no placeholder colour/,
    ],
    ['alignment of a field', { field: { align: 'center' } }, /field "Email": text aligned center/],
    [
      'value of a field',
      { field: { value: 'a@b.c', placeholder: undefined, runs: [run('a@b.c')] } },
      /shows "a@b.c" in the port/,
    ],
    [
      'checked state',
      { box: { states: { checked: true } } },
      /state: checkbox "Agree" is not checked in the original, checked/,
    ],
    [
      'disabled state',
      { buttonItem: { states: { disabled: true } } },
      /button "Save" is not disabled in the original, disabled/,
    ],
  ];
  for (const [what, port, re] of texts)
    it(`finds another ${what}`, () => {
      const found = judge(port);
      assert.ok(found.length >= 1 && found.length <= 2, `${found.length}: ${found.join('\n')}`);
      assert.ok(
        found.some((f) => re.test(f)),
        found.join('\n'),
      );
    });

  it('reports one surface once, however many items sit on it', () => {
    const two = (source: 'web' | 'rn-tree', surface: LookSurface | undefined): ElementTree => ({
      ...screen(source),
      items: [0, 1, 2].map((i) => text(`Row ${i}`, fr(30, 50 + i * 25, 60, 20), { surface })),
    });
    const found = compareTrees(two('web', card), two('rn-tree', undefined)).findings;
    assert.equal(found.length, 1);
  });

  it('a symbol drawn with views counts as the symbol, in the right colour only', () => {
    const symbol = { runs: [run('✕', { fg: '#cc0000' })], textRect: fr(184, 214, 16, 20) };
    const drawn = (color: string) => ({
      runs: undefined,
      textRect: undefined,
      marks: [{ rect: fr(185, 223, 14, 2), color }],
    });
    assert.deepEqual(judge({ button: drawn('#cc0000') }, { button: symbol }), []);
    only(judge({ button: drawn('#0000cc') }, { button: symbol }), /color: "✕" on button/);
    only(
      judge({ button: { runs: undefined, textRect: undefined } }, { button: symbol }),
      /missing: text "✕"/,
    );
  });

  it('corners larger than half the shorter side are the same pill (rounded-full against 9999), smaller ones are compared', () => {
    const pill = (radius: number) => ({
      titleLook: { surface: { ...card, rect: fr(16, 40, 60, 20), radius } },
    });
    assert.deepEqual(judge(pill(9999), pill(33554400)), []);
    assert.deepEqual(judge(pill(10), pill(33554400)), []);
    only(judge(pill(6), pill(33554400)), /corners of 6 dp in the port, 10 dp in the original/);
  });

  it('a pressed toggle (aria-pressed) is selected or checked in the port; a lost state is reported', () => {
    const states = (st: Record<string, boolean>) => ({ buttonItem: { states: st } });
    assert.deepEqual(judge(states({ selected: true }), states({ pressed: true })), []);
    assert.deepEqual(judge(states({ checked: true }), states({ pressed: true })), []);
    assert.deepEqual(judge(states({}), states({ pressed: false })), []);
    only(
      judge(states({}), states({ pressed: true })),
      /pressed in the original, not selected or checked in the port/,
    );
    only(
      judge(states({ selected: true }), states({ pressed: false })),
      /not pressed in the original, selected or checked in the port/,
    );
  });

  it('colours sampled from the screenshot are compared under a blurring backdrop too: the original draws them the same every time', () => {
    // The original captured twice gave dE 0.00 on all 258 colours sampled under its two dialogs' backdrop-blur (seventh sample, run
    // 50015560229, docs/trust/expo-blur-noise.md): what differs is the port's missing blur, which a person sees.
    const sampled = (under: boolean, bg: string) => ({
      buttonItem: { underBackdrop: under, style: { fg: '#ffffff', bg, source: 'pixels' as const } },
    });
    only(judge(sampled(true, '#202020'), sampled(true, '#0000ff')), /background #202020 vs #0000ff/);
    only(judge(sampled(false, '#202020'), sampled(false, '#0000ff')), /background #202020 vs #0000ff/);
  });

  it('a box cut by the fold is judged by its visible edges', () => {
    const long = (h: number) => ({ titleLook: { surface: { ...card, rect: fr(16, 40, 352, h) } } });
    assert.deepEqual(judge(long(1400), long(900)), []);
  });

  it('is off when one side does not declare its look, so earlier recordings are judged as before', () => {
    const old = screen('rn-tree', { title: run('Title') });
    delete old.capabilities?.look;
    assert.deepEqual(compareTrees(screen('web'), old).findings, []);
  });
});

type F = {
  tag: number;
  type?: string;
  memoizedProps?: unknown;
  stateNode?: unknown;
  child?: F | null;
  sibling?: F | null;
};
const host = (type: string, props: Record<string, unknown>, ...kids: F[]): F => {
  const f: F = { tag: 5, type, memoizedProps: props, stateNode: { frame: props.__frame } };
  f.child = kids[0] ?? null;
  kids.forEach((k, i) => {
    k.sibling = kids[i + 1] ?? null;
  });
  return f;
};
const raw = (s: string): F => ({ tag: 6, memoizedProps: s });
const walk = (f: F) =>
  walkHostTree(f, {
    window: { w: 384, h: 800 },
    frameOf: (x) => (x.stateNode as { frame?: Rect } | undefined)?.frame ?? null,
  });

describe('declared look in the in-app React Native tree', () => {
  it('resolves inheritance, defaults, alpha and the painted view behind a text', async () => {
    const [t] = await walk(
      host(
        'RCTView',
        { __frame: fr(0, 0, 384, 800), style: { backgroundColor: '#000000' } },
        host(
          'RCTView',
          {
            __frame: fr(16, 16, 352, 60),
            style: [{ backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1 }, { opacity: 0.5 }],
          },
          host(
            'RCTText',
            {
              __frame: fr(20, 20, 100, 20),
              numberOfLines: 1,
              style: { textAlign: 'center', textTransform: 'uppercase' },
            },
            raw('plain '),
            host(
              'RCTVirtualText',
              { style: { color: 'rgba(0,0,0,0.5)', fontWeight: 'bold', backgroundColor: '#ff0000' } },
              raw('tag'),
            ),
          ),
        ),
      ),
    );
    assert.equal(t.look?.bg, '#808080');
    assert.deepEqual(t.look?.surface, {
      rect: fr(16, 16, 352, 60),
      bg: '#808080',
      radius: 8,
      borders: { t: [1, '#000000'], r: [1, '#000000'], b: [1, '#000000'], l: [1, '#000000'] },
    });
    assert.equal(t.look?.align, 'center');
    assert.equal(t.look?.maxLines, 1);
    const [a, b] = t.look?.runs ?? [];
    assert.deepEqual([a.fontSize, a.fontWeight, a.transform, a.bg], [14, 400, 'uppercase', undefined]);
    assert.deepEqual([b.fontWeight, b.transform, b.bg], [700, 'uppercase', '#800000']);
  });

  it('reads a field: placeholder with or without a declared colour, value, alignment', async () => {
    const field = (props: Record<string, unknown>) =>
      walk(
        host(
          'RCTView',
          {},
          host('AndroidTextInput', { __frame: fr(0, 0, 100, 40), accessibilityLabel: 'Name', ...props }),
        ),
      );
    const [bare] = await field({ placeholder: 'Ann' });
    assert.deepEqual(bare.look?.placeholder, { text: 'Ann' });
    const [grey] = await field({
      placeholder: 'Ann',
      placeholderTextColor: '#999999',
      style: { textAlign: 'center' },
    });
    assert.deepEqual(grey.look?.placeholder, { text: 'Ann', color: '#999999' });
    assert.equal(grey.look?.align, 'center');
    const [full] = await field({ placeholder: 'Ann', text: 'Bob' });
    assert.equal(full.look?.placeholder, undefined);
    assert.equal(full.look?.value, 'Bob');
    const [secret] = await field({ secureTextEntry: true, text: 'hunter2' });
    assert.ok(!JSON.stringify(secret.look).includes('hunter2'));
  });

  it('lists an svg icon and an icon-font glyph as images with their colour, and the texts and marks of a control', async () => {
    const nodes = await walk(
      host(
        'RCTView',
        { __frame: fr(0, 0, 200, 40), accessibilityRole: 'button', accessibilityState: { disabled: true } },
        host(
          'RNSVGSvgViewAndroid',
          { __frame: fr(0, 0, 24, 24), color: '#00ff00' },
          host('RNSVGGroup', {}, host('RNSVGPath', { stroke: { type: 2 }, fill: 'none' })),
        ),
        host('RCTText', { __frame: fr(30, 0, 24, 24), style: { color: '#ff0000' } }, raw('')),
        host('RCTText', { __frame: fr(60, 0, 50, 24) }, raw('Save')),
        host('RCTView', { __frame: fr(150, 10, 14, 2), style: { backgroundColor: '#0000ff' } }),
      ),
    );
    assert.deepEqual(
      nodes.map((x) => [x.kind, x.look?.icon, x.look?.inControl]),
      [
        ['control', undefined, undefined],
        ['image', '#00ff00', true],
        ['image', '#ff0000', true],
        ['text', undefined, true],
      ],
    );
    assert.deepEqual(nodes[0].states, { disabled: true });
    assert.deepEqual(nodes[0].look?.marks, [{ rect: fr(150, 10, 14, 2), color: '#0000ff' }]);
  });

  it('moves the frames of the look with the origin', async () => {
    const nodes = await walk(
      host(
        'RCTView',
        { __frame: fr(10, 10, 100, 40), style: { backgroundColor: '#eeeeee' } },
        host('RCTText', { __frame: fr(12, 12, 50, 20) }, raw('A')),
      ),
    );
    const dump: RnDump = {
      schema: 'rwa.rn-tree.v0',
      producer: { look: true },
      window: { w: 384, h: 800, scale: 2, fontScale: 1 },
      root: fr(0, 0, 384, 800),
      nodes: nodes as RnDump['nodes'],
    };
    const tree = rnTreeToTree(dump, {
      scale: 2,
      screen: { w: 768, h: 1600 },
      statusBarDp: 24,
      navBarDp: 0,
      origin: { x: 1, y: 24 },
    });
    assert.equal(tree.capabilities?.look, true);
    assert.deepEqual(tree.items[0].look?.surface?.rect, fr(11, 34, 100, 40));
  });
});
