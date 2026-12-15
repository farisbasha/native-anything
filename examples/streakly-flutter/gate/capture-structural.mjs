// Captures the five Streakly screens from BOTH apps on a phone (adb) as neutral element trees, the same
// <state>.png + <state>.tree.json files `rwa web capture` writes, so `rwa web compare` can compare a React Native
// original with a Flutter port structurally (text, controls, order, position, size, colour) instead of pixel by pixel.
//
//   ANDROID_SERIAL=<serial> node capture-structural.mjs <out-dir> [rn|flutter|both]
//
// Seeds the same fixture first (seed/seed.mjs). Writes <out-dir>/original{,-b}/ and <out-dir>/flutter{,-b}/ (-b = a second
// capture of the same app: the noise run). Experimental, example-only tooling; RWA_DIST points at the built dist/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = process.env.RWA_DIST ?? path.resolve(here, '../../../dist');
const { uiautomatorToTree } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/structural/adapters/uiautomator.js')).href
);

const SERIAL = process.env.ANDROID_SERIAL;
if (!SERIAL) throw new Error('set ANDROID_SERIAL to the adb serial of the phone (adb devices)');
const ORIGINAL = process.env.ORIGINAL_PKG ?? 'com.matteo.streakly';
const FLUTTER = process.env.FLUTTER_PKG ?? 'dev.nativeanything.streakly_flutter';
const adb = (...a) => execFileSync('adb', ['-s', SERIAL, ...a], { maxBuffer: 64 * 1024 * 1024 });
const adbs = (...a) => adb(...a).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [, , outDir, which = 'both'] = process.argv;
if (!outDir) throw new Error('usage: capture-structural.mjs <out-dir> [rn|flutter|both]');
const screens = [
  ['settings', '/settings'],
  ['new', '/new'],
  ['edit', '/edit/h1'],
  ['today', '/'],
  ['habit', '/habit/h1'],
];

const size = /(\d+)x(\d+)/.exec(adbs('shell', 'wm', 'size')).slice(1).map(Number);
const scale = Number(/(\d+)/.exec(adbs('shell', 'wm', 'density'))[1]) / 160;
const win = adbs('shell', 'dumpsys', 'window');
const sb = /type=ITYPE_STATUS_BAR frame=\[0,0\]\[\d+,(\d+)\]/.exec(win) ?? /statusBars.*?Rect\(0, 0 - \d+, (\d+)\)/.exec(win);
const statusBarDp = sb ? Number(sb[1]) / scale : 24;

function dump() {
  adb('shell', 'uiautomator', 'dump', '/sdcard/rwa-ui.xml');
  return adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml');
}
function optsFor(pkg, xml) {
  const root = new RegExp(`package="${pkg.replaceAll('.', '\\.')}"[^>]*bounds="\\[0,0\\]\\[\\d+,(\\d+)\\]"`).exec(xml);
  const bottom = root ? Number(root[1]) : size[1];
  return { scale, screen: { w: size[0], h: size[1] }, statusBarDp, navBarDp: (size[1] - bottom) / scale, packageName: pkg };
}

async function settle(pkg) {
  let prev = '';
  let same = 0;
  for (let i = 0; i < 80 && same < 3; i++) {
    await sleep(700);
    let xml;
    try {
      xml = dump();
    } catch {
      continue; // "could not get idle state": an animation is running
    }
    const tree = uiautomatorToTree(xml, optsFor(pkg, xml));
    const sig = JSON.stringify(tree.items.map((x) => [x.text || x.name, Math.round(x.rect.x), Math.round(x.rect.y)]));
    same = tree.items.length >= 3 && sig === prev ? same + 1 : 0;
    prev = sig;
    if (same >= 3) return xml;
  }
  throw new Error(`${pkg} never settled`);
}

function open(kind, route) {
  const pkg = kind === 'flutter' ? FLUTTER : ORIGINAL;
  adb('shell', 'am', 'force-stop', ORIGINAL);
  adb('shell', 'am', 'force-stop', FLUTTER);
  if (kind === 'flutter') {
    const comp = adbs('shell', 'cmd', 'package', 'resolve-activity', '--brief', '-c', 'android.intent.category.LAUNCHER', FLUTTER).trim().split('\n').pop();
    adb('shell', `am start -S -W -n ${comp} --es NativeAnyRoute '${route}'`);
  } else {
    const url = `habitsapp://${route.replace(/^\//, '')}`;
    adb('shell', `am start -S -W -a android.intent.action.VIEW -d '${url}' ${ORIGINAL}`);
  }
  return pkg;
}

async function captureSet(kind, dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, route] of screens) {
    const pkg = open(kind, route);
    const xml = await settle(pkg);
    await sleep(400);
    const png = adb('exec-out', 'screencap', '-p');
    const xml2 = dump();
    const tree = uiautomatorToTree(xml2, optsFor(pkg, xml2));
    tree.meta = { device: SERIAL, app: kind, route };
    const base = path.join(dir, name);
    fs.writeFileSync(`${base}.png`, png);
    fs.writeFileSync(`${base}.tree.json`, `${JSON.stringify(tree, null, 2)}\n`);
    fs.writeFileSync(`${base}.ui.xml`, xml2);
    console.log(kind, name, tree.items.length, 'items');
  }
}

execFileSync('node', [path.join(here, '../seed/seed.mjs')], {
  env: { ...process.env, NATIVEANY_SERIAL: SERIAL, NATIVEANY_ORIGINAL_PKG: ORIGINAL, NATIVEANY_NATIVE_PKG: FLUTTER },
  stdio: 'inherit',
});
if (which !== 'flutter') {
  await captureSet('rn', path.join(outDir, 'original'));
  await captureSet('rn', path.join(outDir, 'original-b'));
}
if (which !== 'rn') {
  await captureSet('flutter', path.join(outDir, 'flutter'));
  await captureSet('flutter', path.join(outDir, 'flutter-b'));
}
adb('shell', 'am', 'force-stop', ORIGINAL);
adb('shell', 'am', 'force-stop', FLUTTER);
