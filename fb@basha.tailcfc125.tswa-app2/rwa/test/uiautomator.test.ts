import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseUiautomatorXml, uiautomatorToTree } from '../src/modes/app/structural/adapters/uiautomator.js';
import { compareTrees } from '../src/modes/app/structural/compare.js';
import { type ElementTree, TREE_SCHEMA } from '../src/modes/app/structural/types.js';

// Shape of a real `uiautomator dump` of a React Native screen (hand-trimmed). 720x1600 px at 2x.
const XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<hierarchy rotation="0">
  <node index="0" text="" class="android.widget.FrameLayout" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[0,0][720,1600]">
    <node index="0" text="" class="android.view.ViewGroup" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[0,48][720,1600]">
      <node index="0" text="Welcome &amp; hello" class="android.widget.TextView" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[24,100][400,148]" />
      <node index="1" text="" class="android.view.ViewGroup" package="app.example" content-desc="" clickable="true" enabled="true" bounds="[24,200][696,300]">
        <node index="0" text="Start" class="android.widget.TextView" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[300,230][420,270]" />
        <node index="1" text="now" class="android.widget.TextView" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[430,230][500,270]" />
      </node>
      <node index="2" text="" class="android.widget.EditText" package="app.example" content-desc="Name" clickable="true" enabled="true" bounds="[24,320][696,380]" />
      <node index="3" text="" class="android.view.ViewGroup" package="app.example" content-desc="" clickable="false" enabled="true" bounds="[0,400][720,500]" />
    </node>
  </node>
  <node index="1" text="12:00" class="android.widget.TextView" package="com.android.systemui" content-desc="" clickable="false" enabled="true" bounds="[0,0][100,48]" />
</hierarchy>`;

describe('uiautomator adapter', () => {
  it('parses nested nodes and unescapes entities', () => {
    const roots = parseUiautomatorXml(XML);
    assert.equal(roots.length, 2);
    assert.equal(roots[0].children[0].children[0].text, 'Welcome & hello');
    assert.equal(roots[0].children[0].children.length, 4);
  });

  it('builds the neutral tree in dp, names controls from their text and drops system UI', () => {
    const tree = uiautomatorToTree(XML, {
      scale: 2,
      screen: { w: 720, h: 1600 },
      statusBarDp: 24,
      navBarDp: 0,
      packageName: 'app.example',
    });
    assert.equal(tree.schema, TREE_SCHEMA);
    assert.deepEqual(tree.viewport, { w: 360, h: 800, scale: 2 });
    assert.equal(tree.contentTop, 24);
    assert.equal(tree.capabilities?.boxes, false);
    const byText = (t: string) => tree.items.find((i) => i.text === t || i.name === t);
    assert.deepEqual(byText('Welcome & hello')?.rect, { x: 12, y: 50, w: 188, h: 24 });
    const button = tree.items.find((i) => i.role === 'button');
    assert.equal(button?.name, 'Start now');
    assert.equal(button?.interactive, true);
    const input = tree.items.find((i) => i.role === 'textbox');
    assert.equal(input?.name, 'Name');
    assert.ok(!tree.items.some((i) => i.text === '12:00'), 'status bar clock is not app content');
  });

  it('compares against a web tree: ignores painted boxes it cannot see, matches text by content', () => {
    const native = uiautomatorToTree(XML, {
      scale: 2,
      screen: { w: 720, h: 1600 },
      statusBarDp: 24,
      navBarDp: 0,
      packageName: 'app.example',
    });
    const web: ElementTree = {
      schema: TREE_SCHEMA,
      source: 'web',
      viewport: { w: 360, h: 800, scale: 2 },
      contentTop: 0,
      contentBottom: 776,
      items: [
        {
          id: 'a',
          role: 'text',
          name: '',
          text: 'Welcome & hello',
          rect: { x: 12, y: 26, w: 188, h: 24 },
          depth: 1,
          interactive: false,
        },
        {
          id: 'b',
          role: 'button',
          name: 'Start now',
          text: '',
          rect: { x: 12, y: 76, w: 336, h: 50 },
          depth: 1,
          interactive: true,
        },
        {
          id: 'c',
          role: 'textbox',
          name: 'Name',
          text: '',
          rect: { x: 12, y: 136, w: 336, h: 30 },
          depth: 1,
          interactive: true,
        },
        {
          id: 'd',
          role: 'container',
          name: '',
          text: '',
          rect: { x: 0, y: 176, w: 360, h: 50 },
          depth: 1,
          interactive: false,
        },
      ],
    };
    const r = compareTrees(web, native);
    assert.equal(r.verdict, 'pass', r.findings.map((f) => f.message).join('\n'));
  });
});
