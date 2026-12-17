import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { parseConfig } from '../src/core/config.js';
import { createImage, fillRect } from '../src/core/util/png.js';
import { extractElements } from '../src/modes/app/comparators/frames.js';
import {
  Adb,
  type AdbExec,
  type AdbResult,
  DEMO_COMMANDS,
  oldTargetWarningButton,
  parseDevices,
  parseInsets,
  parseResolvedActivity,
  parseTargetSdk,
  parseWmDensity,
  parseWmSize,
} from '../src/modes/app/drivers/android/adb.js';
import { isBlankFrame, routeUrl } from '../src/modes/app/drivers/android/capture.js';
import {
  elementsToHierarchy,
  extractAndroidElements,
  parseUiDump,
  systemInsets,
  systemWindowCover,
} from '../src/modes/app/drivers/android/uidump.js';

const fixture = (n: string) =>
  fs.readFileSync(new URL(`../../test/fixtures/android/${n}`, import.meta.url), 'utf8');

const ok = (out: string | Buffer = ''): AdbResult => ({
  code: 0,
  out: Buffer.isBuffer(out) ? out : Buffer.from(out),
  err: '',
});

/** Fake adb: records every call, answers from a lookup of substring -> reply. */
function fake(replies: Record<string, string | Buffer | AdbResult> = {}) {
  const calls: string[][] = [];
  const exec: AdbExec = async (args) => {
    calls.push(args);
    const line = args.join(' ');
    for (const [k, v] of Object.entries(replies)) {
      if (line.includes(k))
        return typeof v === 'object' && 'code' in v ? (v as AdbResult) : ok(v as string | Buffer);
    }
    return ok();
  };
  return { adb: new Adb('SER', exec), calls };
}

describe('adb parsing', () => {
  it('lists devices with state and model', () => {
    const d = parseDevices(
      'List of devices attached\nR9WR60EPVAJ device usb:1-1 product:a22xnsxx model:SM_A225F device:a22 transport_id:3\nemulator-5554 offline\n\n',
    );
    assert.deepEqual(
      d.map((x) => [x.serial, x.state, x.model]),
      [
        ['R9WR60EPVAJ', 'device', 'SM_A225F'],
        ['emulator-5554', 'offline', undefined],
      ],
    );
  });

  it('prefers the override size and density over the physical ones', () => {
    assert.deepEqual(parseWmSize('Physical size: 1080x2408\nOverride size: 720x1600\n'), { w: 720, h: 1600 });
    assert.deepEqual(parseWmSize('Physical size: 1080x2408\n'), { w: 1080, h: 2408 });
    assert.equal(parseWmDensity('Physical density: 450\nOverride density: 320\n'), 320);
    assert.equal(parseWmDensity('Physical density: 450\n'), 450);
    assert.equal(parseWmSize('nothing'), null);
  });

  it('finds the launcher activity on the last matching line', () => {
    assert.equal(
      parseResolvedActivity(
        'priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\ncom.matteo.streakly/.MainActivity\n',
      ),
      'com.matteo.streakly/.MainActivity',
    );
    assert.equal(parseResolvedActivity('No activity found'), null);
  });
});

describe('system bar insets', () => {
  it('reads Android 13 InsetsSource lines', () => {
    const text = `        InsetsSource type=ITYPE_STATUS_BAR frame=[0,0][1080,65] visible=false
        InsetsSource type=ITYPE_NAVIGATION_BAR frame=[0,2273][1080,2408] visible=false
        InsetsSource type=ITYPE_IME frame=[0,0][0,0] visible=false`;
    assert.deepEqual(parseInsets(text, 2408), { top: 65, bottom: 135 });
  });

  it('reads Android 14+ lines and gesture navigation', () => {
    const text = `InsetsSource: {type=statusBars frame=[0,0][1080,118] visible=true}
InsetsSource: {type=navigationBars frame=[0,2336][1080,2400] visible=true}`;
    assert.deepEqual(parseInsets(text, 2400), { top: 118, bottom: 64 });
  });

  it('returns null when the dump has no insets', () => {
    assert.equal(parseInsets('nothing here', 2408), null);
  });
});

describe('adb commands', () => {
  it('cold-starts with the route as an intent extra and force-stop first', async () => {
    const { adb, calls } = fake({ 'resolve-activity': 'x\ncom.p/.Main\n' });
    await adb.launch('com.p', { RwaRoute: '/habit/h1' });
    const start = calls.find((a) => a[1]?.startsWith('am start'));
    assert.ok(start);
    assert.match(start[1], /am start -S -W -n com\.p\/\.Main --es RwaRoute '\/habit\/h1'/);
  });

  it('opens a deep link inside one package only', async () => {
    const { adb, calls } = fake();
    await adb.openUrl('com.p', routeUrl('habitsapp', '/habit/h1'));
    assert.match(calls[0][1], /-a android\.intent\.action\.VIEW -d 'habitsapp:\/\/habit\/h1' com\.p$/);
  });

  it('reports a failed am start', async () => {
    const { adb } = fake({ 'am start': 'Error: Activity class does not exist.' });
    await assert.rejects(adb.openUrl('com.p', 'x://y'), /deep link failed/);
  });

  it('only accepts real PNG bytes from screencap', async () => {
    const png = PNG.sync.write(createImage(4, 4));
    assert.ok((await fake({ screencap: png }).adb.screenshot()).equals(png));
    await assert.rejects(
      fake({ screencap: Buffer.from('error: closed') }).adb.screenshot(),
      /did not return a PNG/,
    );
    await assert.rejects(
      fake({ screencap: { code: 1, out: png, err: 'adb: device offline' } }).adb.screenshot(),
      /device offline/,
    );
  });

  it('strips the status line from a uiautomator dump', async () => {
    const { adb } = fake({ uiautomator: fixture('uidump-sample.xml') });
    const xml = await adb.uiDump();
    assert.ok(xml.startsWith('<?xml'));
    assert.ok(xml.endsWith('</hierarchy>'));
    await assert.rejects(
      fake({ uiautomator: 'ERROR: could not get idle state.' }).adb.uiDump(),
      /uiautomator dump failed/,
    );
  });

  it('prepare saves the previous state, restore puts it back', async () => {
    const { adb, calls } = fake({
      'cmd uimode night': 'Night mode: yes',
      'get system font_scale': '1.0\n',
      'get global sysui_demo_allowed': 'null\n',
    });
    const before = await adb.prepare('light');
    assert.equal(before.night, 'yes');
    const sh = calls.map((a) => a[1] ?? '').join('\n');
    assert.match(sh, /cmd uimode night no/);
    assert.match(sh, /settings put system font_scale 1\.0/);
    assert.match(sh, /settings put global sysui_demo_allowed 1/);
    assert.match(sh, /-e command clock -e hhmm 0941/);
    calls.length = 0;
    await adb.restore(before);
    const back = calls.map((a) => a[1] ?? '').join('\n');
    assert.match(back, /-e command exit/);
    assert.match(back, /cmd uimode night yes/);
    assert.match(back, /settings delete global sysui_demo_allowed/);
  });

  it('demo mode fixes clock, battery and notifications', () => {
    const flat = DEMO_COMMANDS.map((c) => c.join(' ')).join('\n');
    assert.match(flat, /clock -e hhmm 0941/);
    assert.match(flat, /battery -e level 100 -e plugged false/);
    assert.match(flat, /notifications -e visible false/);
  });
});

describe('uiautomator elements', () => {
  const nodes = parseUiDump(fixture('uidump-sample.xml'));
  const screen = { w: 1080, h: 2408 };

  it('parses nodes and decodes entities', () => {
    assert.equal(nodes.length, 10);
    assert.equal(nodes.find((n) => n.desc.startsWith('Drink'))?.desc, 'Drink water & stretch');
    assert.equal(nodes.find((n) => n.text.startsWith('Rock'))?.text, 'Rock & Roll "live"');
  });

  it('reads the system bar heights from system UI nodes', () => {
    assert.deepEqual(systemInsets(nodes, screen.h), { top: 96, bottom: 120 });
  });

  it('returns labelled app elements in dp, in reading order, without system UI or hidden nodes', () => {
    const scale = 450 / 160;
    const els = extractAndroidElements(nodes, scale, screen, { topPt: 96 / scale, bottomPt: 2288 / scale });
    assert.deepEqual(
      els.map((e) => e.label),
      ['Today', 'Drink water & stretch', 'Rock & Roll "live"'],
    );
    assert.deepEqual(els[0], { label: 'Today', x: 16, y: 64, w: 90.7, h: 28.4 });
  });

  it('honours ignore labels (exact and /regex/)', () => {
    const els = extractAndroidElements(nodes, 1, screen, {
      topPt: 0,
      bottomPt: 5000,
      ignore: ['Today', '/^Rock/'],
    });
    assert.ok(!els.some((e) => e.label === 'Today' || e.label.startsWith('Rock')));
  });
});

describe('covered pages', () => {
  const node = (xml: string) => `<?xml version='1.0' ?><hierarchy rotation="0">${xml}</hierarchy>`;
  const page = (label: string, body = '') =>
    `<node text="" content-desc="" package="p" class="V" bounds="[0,0][1080,2408]"><node text="${label}" package="p" class="T" bounds="[40,100][400,160]" />${body}</node>`;

  it('drops a page that an earlier (front-most) full-screen sibling covers (transparent-modal stack)', () => {
    const nodes = parseUiDump(
      node(
        `<node text="" content-desc="" package="p" class="F" bounds="[0,0][1080,2408]">${page('Settings')}${page('Today')}</node>`,
      ),
    );
    const els = extractAndroidElements(nodes, 1, { w: 1080, h: 2408 }, { topPt: 0, bottomPt: 5000 });
    assert.deepEqual(
      els.map((e) => e.label),
      ['Settings'],
    );
  });

  it('keeps a page when the earlier full-screen sibling holds no label (empty overlay)', () => {
    const empty = '<node text="" content-desc="" package="p" class="V" bounds="[0,0][1080,2408]" />';
    const nodes = parseUiDump(
      node(
        `<node text="" content-desc="" package="p" class="F" bounds="[0,0][1080,2408]">${empty}${page('Today')}</node>`,
      ),
    );
    const els = extractAndroidElements(nodes, 1, { w: 1080, h: 2408 }, { topPt: 0, bottomPt: 5000 });
    assert.deepEqual(
      els.map((e) => e.label),
      ['Today'],
    );
  });

  it('keeps small later siblings (a card after a header does not cover it)', () => {
    const small = '<node text="Card" package="p" class="T" bounds="[40,300][1000,600]" />';
    const nodes = parseUiDump(
      node(
        `<node text="" package="p" class="F" bounds="[0,0][1080,2408]"><node text="Header" package="p" class="T" bounds="[40,100][400,160]" />${small}</node>`,
      ),
    );
    const els = extractAndroidElements(nodes, 1, { w: 1080, h: 2408 }, { topPt: 0, bottomPt: 5000 });
    assert.deepEqual(
      els.map((e) => e.label),
      ['Header', 'Card'],
    );
  });
});

describe('blank frames and config', () => {
  const solid = (rgb: [number, number, number]): PNG => {
    const img = createImage(100, 200);
    fillRect(img, 0, 0, 100, 200, rgb);
    return img;
  };
  it('rejects black launch frames and one-colour splashes, accepts content', () => {
    assert.equal(isBlankFrame(solid([0, 0, 0])), true);
    const splash = solid([91, 91, 214]);
    fillRect(splash, 45, 95, 10, 10, [255, 255, 255]);
    assert.equal(isBlankFrame(splash), true);
    const content = solid([255, 255, 255]);
    fillRect(content, 10, 40, 80, 60, [20, 20, 30]);
    fillRect(content, 10, 120, 80, 30, [200, 80, 80]);
    assert.equal(isBlankFrame(content), false);
  });

  it('android configs default to device-derived scale and bars', () => {
    const cfg = parseConfig(
      {
        platform: 'android',
        original: { bundleId: 'a.b', scheme: 's', app: 'o.apk' },
        native: { bundleId: 'c.d', app: 'n.apk' },
        screens: [{ name: 'x', route: '/' }],
      },
      '/tmp/x',
    );
    assert.equal(cfg.platform, 'android');
    assert.equal(cfg.device, '');
    assert.equal(cfg.scale, 0);
    assert.equal(cfg.statusBarPt, 0);
  });

  it('ios configs are unchanged', () => {
    const cfg = parseConfig(
      {
        original: { bundleId: 'a.b', scheme: 's' },
        native: { bundleId: 'c.d', app: 'n.app' },
        screens: [{ name: 'x', route: '/' }],
      },
      '/tmp/x',
    );
    assert.equal(cfg.platform, 'ios');
    assert.equal(cfg.device, 'iPhone 16');
    assert.equal(cfg.scale, 3);
    assert.equal(cfg.statusBarPt, 62);
  });
});

describe('parity loop parity with iOS', () => {
  const src = (f: string) => fs.readFileSync(new URL(`../../src/modes/app/${f}`, import.meta.url), 'utf8');
  it('the Android loop applies the same pixel-pass rule as the iOS one (surface check included)', () => {
    for (const f of ['run.ts', 'run-android.ts']) {
      const code = src(f);
      assert.match(code, /pixel\.inkMatch >= cfg\.thresholds\.inkMatch/, f);
      assert.match(code, /pixel\.largestClusterPx <= cfg\.thresholds\.maxClusterPx/, f);
      assert.match(code, /pixel\.surfaceClusterPx <= cfg\.thresholds\.maxClusterPx/, f);
    }
  });

  it('the noise-floor hierarchy round-trips through the frame extractor', () => {
    const els = [
      { label: 'Today', x: 16, y: 64, w: 91, h: 28 },
      { label: 'Settings', x: 300, y: 60, w: 48, h: 48 },
    ];
    const back = extractElements(elementsToHierarchy(els, { w: 384, h: 856 }), { topPt: 24, bottomPt: 800 });
    assert.deepEqual(
      back.map((e) => [e.label, e.x, e.y, e.w, e.h]),
      [...els].sort((p, q) => p.y - q.y || p.x - q.x).map((e) => [e.label, e.x, e.y, e.w, e.h]),
    );
  });
});

describe('android: old-target warning and system dialogs', () => {
  const warning = parseUiDump(fixture('uidump-old-target-warning.xml'));

  it('reads targetSdk from dumpsys package', () => {
    assert.equal(parseTargetSdk('    versionCode=3 minSdk=16 targetSdk=23\n'), 23);
    assert.equal(parseTargetSdk('no such package'), null);
  });

  it('finds the OK button of the warning, and nothing on an application screen', () => {
    assert.deepEqual(oldTargetWarningButton(warning), { x: 936, y: 1497 });
    assert.equal(oldTargetWarningButton(parseUiDump(fixture('uidump-sample.xml'))), null);
  });

  it('a system dialog in front is a cover; an application screen is not', () => {
    assert.match(systemWindowCover(warning) ?? '', /^android window: Minimal/);
    assert.equal(systemWindowCover(parseUiDump(fixture('uidump-sample.xml'))), null);
  });

  it('acknowledges the warning only for an old target, and taps OK', async () => {
    const dump = fixture('uidump-old-target-warning.xml');
    let tapped = false;
    const calls: string[][] = [];
    const exec: AdbExec = async (args) => {
      calls.push(args);
      const line = args.join(' ');
      if (line.includes('min_supported_target_sdk')) return ok('28\n');
      if (line.includes('dumpsys package')) return ok('    versionCode=3 minSdk=16 targetSdk=23\n');
      if (line.includes('resolve-activity')) return ok('priority=0\ncom.old/.Main\n');
      if (line.includes('uiautomator'))
        return ok(tapped ? '<?xml version="1.0"?><hierarchy></hierarchy>' : dump);
      if (line.includes('input tap')) tapped = true;
      return ok();
    };
    assert.equal(await new Adb('SER', exec).acknowledgeOldTargetWarning('com.old', 3000), true);
    assert.ok(calls.some((c) => c.join(' ').includes('input tap 936 1497')));
    assert.ok(calls.some((c) => c.join(' ').includes('am force-stop com.old')));
  });

  it('does nothing for an application with a recent target', async () => {
    const { adb, calls } = fake({ min_supported_target_sdk: '28\n', 'dumpsys package': 'targetSdk=35\n' });
    assert.equal(await adb.acknowledgeOldTargetWarning('com.new', 1000), false);
    assert.ok(!calls.some((c) => c.join(' ').includes('am start')));
  });
});
