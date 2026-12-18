import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

/** The Android capture script against a fake `adb`: which commands it sends and what it leaves behind when a state cannot be reached. */
const repo = path.resolve(import.meta.dirname, '../..');
const script = path.join(repo, 'packs/react-web-to-expo/snippets/capture-android.mjs');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-adb-'));
  const log = path.join(dir, 'adb.log');
  const node = (cls: string, text: string, y: number, extra = '') =>
    `<node index="0" text="${text}" class="${cls}" package="dev.test" content-desc="" clickable="false" ${extra} bounds="[0,${y}][400,${y + 60}]"/>`;
  const xml = `<?xml version="1.0"?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" package="dev.test" content-desc="" clickable="false" bounds="[0,0][1080,2340]">${[
    node('android.widget.TextView', 'Title', 100),
    node('android.widget.TextView', 'Body', 200),
    node('android.widget.EditText', 'old', 300, 'content-desc="Name" focusable="true"').replace(
      'content-desc="" ',
      '',
    ),
    node('android.widget.Button', 'Save', 400).replace('clickable="false"', 'clickable="true"'),
  ].join('')}</node></hierarchy>`;
  fs.writeFileSync(path.join(dir, 'ui.xml'), xml);
  fs.writeFileSync(
    path.join(dir, 'adb'),
    `#!${process.execPath}
const fs = require('fs'); const a = process.argv.slice(4); fs.appendFileSync(${JSON.stringify(log)}, a.join(' ') + '\\n');
const s = a.join(' ');
if (s === 'shell wm size') console.log('Physical size: 1080x2408');
else if (s === 'shell wm density') console.log('Physical density: 450');
else if (s.startsWith('exec-out sh -c cat')) process.stdout.write(fs.readFileSync(${JSON.stringify(path.join(dir, 'ui.xml'))}));
else if (s.startsWith('exec-out screencap')) process.stdout.write('png');
else if (s === 'shell dumpsys window') console.log('  mCurrentFocus=Window{4c1d u0 dev.test/dev.test.MainActivity}');
`,
    { mode: 0o755 },
  );
  return { dir, log };
}

describe('Android capture script', () => {
  it('keeps going after a state it cannot reach, clears its own app only, and quotes what it types', () => {
    const { dir, log } = setup();
    const out = path.join(dir, 'out');
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, 'gone.tree.json'), '{"stale":true}');
    fs.writeFileSync(
      path.join(dir, 'flow.json'),
      JSON.stringify({
        states: [
          { name: 'gone', actions: [{ tap: 'No such button' }] },
          { name: 'typed', actions: [{ type: { selector: '#name', text: "Ann O'Hara; rm" } }] },
          { name: 'accent', actions: [{ type: { selector: '#name', text: 'é' } }] },
        ],
      }),
    );
    const run = (env: Record<string, string>) =>
      spawnSync(process.execPath, [script, path.join(dir, 'flow.json'), out], {
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${dir}:${process.env.PATH}`,
          ANDROID_SERIAL: 'fake',
          RWA_DIST: path.join(repo, 'dist'),
          RWA_TREE: '0',
          RWA_FIELD_NAMES: '{"#name":"Name"}',
          ...env,
        },
      });
    const r = run({ RWA_APP_PACKAGE: 'dev.test', RWA_APP_SCHEME: 'test' });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /2 state\(s\) not captured: gone, accent/);
    assert.deepEqual(
      fs.readdirSync(out).filter((f) => f.endsWith('.tree.json')),
      ['typed.tree.json'],
    );
    assert.match(fs.readFileSync(path.join(out, 'gone.failed.json'), 'utf8'), /No such button/);
    const sent = fs.readFileSync(log, 'utf8').split('\n');
    assert.equal(sent.filter((l) => l === 'shell pm clear dev.test').length, 3, 'once per state');
    assert.equal(
      sent.filter((l) => l.startsWith('shell am start')).length,
      3,
      'one start per state when the app comes to the front',
    );
    assert.ok(
      sent.includes(`shell input text 'Ann%sO'\\''Hara;%srm'`),
      sent.filter((l) => l.includes('input text')).join('\n'),
    );
    assert.ok(sent.includes('shell input keyevent 123 67 67 67 67'), 'the old text is deleted first');
    // Typing is key events, which take the device out of touch mode: the next launch then gives focus to a scroll view, which scrolls
    // the page (eighth sample, diagnostic run 50095674841). A tap on the field just typed into brings touch mode back.
    const typed = sent.findIndex((l) => l.startsWith(`shell input text 'Ann`));
    const fieldTap = 'shell input tap 200 330';
    assert.equal(sent[typed + 1], fieldTap, sent.slice(typed, typed + 3).join('\n'));
    const dumps = sent.map((l, i) => [l, i] as const).filter(([l]) => l.startsWith('shell uiautomator dump'));
    assert.ok(dumps.length > 0);
    for (const [, i] of dumps)
      assert.equal(
        sent[i - 1],
        'shell rm -f /sdcard/rwa-ui.xml',
        'the previous dump is removed before every dump',
      );
  });

  it('captures a state no sooner than the timer wait after its last action, and records the time in the tree', () => {
    const { dir } = setup();
    const out = path.join(dir, 'out');
    fs.mkdirSync(out);
    fs.writeFileSync(
      path.join(dir, 'flow.json'),
      JSON.stringify({ states: [{ name: 'home' }, { name: 'saved', actions: [{ tap: 'Save' }] }] }),
    );
    const r = spawnSync(process.execPath, [script, path.join(dir, 'flow.json'), out], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        ANDROID_SERIAL: 'fake',
        RWA_DIST: path.join(repo, 'dist'),
        RWA_TREE: '0',
        RWA_TIMER_WAIT_MS: '4000',
        RWA_APP_PACKAGE: 'dev.test',
        RWA_APP_SCHEME: 'test',
      },
    });
    assert.equal(r.status, 0, r.stderr);
    for (const name of ['home', 'saved']) {
      const meta = JSON.parse(fs.readFileSync(path.join(out, `${name}.tree.json`), 'utf8')).meta;
      assert.ok(
        meta.sinceActionMs >= 4000,
        `${name}: captured ${meta.sinceActionMs} ms after its last action`,
      );
      assert.equal(meta.timerWaitMs, 4000);
    }
  });

  it('launch only: opens every route of the flow and reaches every state, keeps screenshots and no tree', () => {
    const { dir } = setup();
    const out = path.join(dir, 'launch');
    fs.mkdirSync(out);
    fs.writeFileSync(
      path.join(dir, 'flow.json'),
      JSON.stringify({ states: [{ name: 'home' }, { name: 'gone', actions: [{ tap: 'No such button' }] }] }),
    );
    const r = spawnSync(process.execPath, [script, path.join(dir, 'flow.json'), out, 'launch'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        ANDROID_SERIAL: 'fake',
        RWA_DIST: path.join(repo, 'dist'),
        RWA_TREE: '0',
        RWA_LAUNCH_ONLY: '1',
        RWA_APP_PACKAGE: 'dev.test',
        RWA_APP_SCHEME: 'test',
      },
    });
    assert.equal(r.status, 1, r.stderr);
    const opens = JSON.parse(fs.readFileSync(path.join(out, 'opens.json'), 'utf8'));
    assert.deepEqual(
      opens.map((o: { route: string; opens: boolean }) => [o.route, o.opens]),
      [['/', true]],
    );
    const states = JSON.parse(fs.readFileSync(path.join(out, 'states.json'), 'utf8'));
    assert.deepEqual(
      states.map((o: { state: string; reached: boolean }) => [o.state, o.reached]),
      [
        ['home', true],
        ['gone', false],
      ],
    );
    const files = fs.readdirSync(out);
    assert.ok(files.includes('root.png') && files.includes('state-home.png'), files.join(' '));
    assert.ok(!files.some((f) => f.endsWith('.tree.json') || f.endsWith('.ui.xml')), files.join(' '));
    assert.match(fs.readFileSync(path.join(out, 'opens.md'), 'utf8'), /\| home \| yes/);
  });

  it('launch only: a route that does not open fails its states without trying them', () => {
    const { dir } = setup();
    const xml = path.join(dir, 'ui.xml');
    fs.writeFileSync(xml, fs.readFileSync(xml, 'utf8').replace('text="Title"', 'text="Unmatched Route"'));
    const out = path.join(dir, 'launch');
    fs.mkdirSync(out);
    fs.writeFileSync(
      path.join(dir, 'flow.json'),
      JSON.stringify({ states: [{ name: 'home' }, { name: 'more', actions: [{ tap: 'Save' }] }] }),
    );
    const r = spawnSync(process.execPath, [script, path.join(dir, 'flow.json'), out, 'launch'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        ANDROID_SERIAL: 'fake',
        RWA_DIST: path.join(repo, 'dist'),
        RWA_TREE: '0',
        RWA_LAUNCH_ONLY: '1',
        RWA_APP_PACKAGE: 'dev.test',
        RWA_APP_SCHEME: 'test',
      },
    });
    assert.equal(r.status, 1, r.stderr);
    const states = JSON.parse(fs.readFileSync(path.join(out, 'states.json'), 'utf8'));
    assert.deepEqual(
      states.map((o: { state: string; reached: boolean; reason: string }) => [o.state, o.reached, o.reason]),
      [
        ['home', false, 'its route / does not open'],
        ['more', false, 'its route / does not open'],
      ],
    );
    assert.match(fs.readFileSync(path.join(out, 'opens.md'), 'utf8'), /not found/);
  });

  it('types into a field below the fold after scrolling to it, as a tap does', () => {
    const { dir, log } = setup();
    const xml = path.join(dir, 'ui.xml');
    // the field "Name" moved far below the visible area
    fs.writeFileSync(
      xml,
      fs.readFileSync(xml, 'utf8').replace('bounds="[0,300][400,360]"', 'bounds="[0,5000][400,5060]"'),
    );
    const out = path.join(dir, 'out');
    fs.mkdirSync(out);
    fs.writeFileSync(
      path.join(dir, 'flow.json'),
      JSON.stringify({
        states: [{ name: 'typed', actions: [{ type: { selector: '#name', text: 'Ann' } }] }],
      }),
    );
    spawnSync(process.execPath, [script, path.join(dir, 'flow.json'), out], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        ANDROID_SERIAL: 'fake',
        RWA_DIST: path.join(repo, 'dist'),
        RWA_TREE: '0',
        RWA_FIELD_NAMES: '{"#name":"Name"}',
        RWA_APP_PACKAGE: 'dev.test',
        RWA_APP_SCHEME: 'test',
      },
    });
    const sent = fs.readFileSync(log, 'utf8').split('\n');
    assert.ok(
      sent.some((l) => l.startsWith('shell input swipe')),
      'a swipe brings the field into view',
    );
    assert.ok(
      !sent.some((l) => l.startsWith('shell input text')),
      'nothing is typed into a field that never came into view',
    );
  });
});
