// Captures flow states from an Expo app running in Expo Go on a phone (adb), writing the same
// <state>.png + <state>.tree.json files as `rwa web capture`.
//
//   ANDROID_SERIAL=<adb serial> node capture-android.mjs <flow.json> <out-dir> [label]
//
// Needs Metro running for the example (gate/metro.sh) and Expo Go installed. RWA_DIST points at the
// built rewrite-anything (default: this repository's dist/). Experimental, example-only tooling.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.RWA_DIST ?? fileURLToPath(new URL('../../../../../dist', import.meta.url));
const { uiautomatorToTree } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/structural/adapters/uiautomator.js')).href
);

const SERIAL = process.env.ANDROID_SERIAL;
if (!SERIAL) throw new Error('set ANDROID_SERIAL to the adb serial of the phone (adb devices)');
const adb = (...a) => execFileSync('adb', ['-s', SERIAL, ...a], { maxBuffer: 64 * 1024 * 1024 });
const adbs = (...a) => adb(...a).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [,, flowFile, outDir, variant = 'faithful'] = process.argv;
const flow = JSON.parse(fs.readFileSync(flowFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const size = /(\d+)x(\d+)/.exec(adbs('shell', 'wm', 'size'))?.slice(1).map(Number);
const density = Number(/(\d+)/.exec(adbs('shell', 'wm', 'density'))?.[1]);
const scale = density / 160;
const insets = adbs('shell', 'dumpsys', 'window');
const sb = /type=ITYPE_STATUS_BAR frame=\[0,0\]\[\d+,(\d+)\]/.exec(insets);
const statusBarDp = sb ? Number(sb[1]) / scale : 24;
// The app window ends where the navigation bar starts: read it from the root node of the dump.
adb('shell', 'uiautomator', 'dump', '/sdcard/rwa-ui.xml');
const rootBottom = Number(/package="host\.exp\.exponent"[^>]*bounds="\[0,0\]\[\d+,(\d+)\]"/.exec(adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml'))?.[1] ?? size[1]);
const navBarDp = (size[1] - rootBottom) / scale;
const opts = { scale, screen: { w: size[0], h: size[1] }, statusBarDp, navBarDp, packageName: 'host.exp.exponent' };
console.error('device', JSON.stringify(opts));

function dump() {
  adb('shell', 'uiautomator', 'dump', '/sdcard/rwa-ui.xml');
  return adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml');
}
const treeNow = () => uiautomatorToTree(dump(), opts);

function launch() {
  adb('shell', 'am', 'force-stop', 'host.exp.exponent');
  adb('reverse', 'tcp:8081', 'tcp:8081');
  const url = `exp://127.0.0.1:8081?__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`;
  adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p host.exp.exponent`);
}

async function settle(label, timeoutMs = 90000) {
  const t0 = Date.now();
  let prev = '';
  let same = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(900);
    const tree = treeNow();
    const sig = JSON.stringify(tree.items.map((i) => [i.text || i.name, Math.round(i.rect.x), Math.round(i.rect.y)]));
    const hasApp = tree.items.length >= 4;
    same = hasApp && sig === prev ? same + 1 : 0;
    prev = sig;
    if (same >= 2) return tree;
  }
  throw new Error(`state "${label}" never settled (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

function tapText(tree, label, nth = 0) {
  const norm = (s) => s.replace(/\s+/g, '');
  const hits = tree.items.filter((i) => i.interactive && norm(i.name).includes(norm(label)) || (i.interactive && norm(label).includes(norm(i.name)) && i.name));
  const hit = hits[nth];
  if (!hit) throw new Error(`nothing to tap with "${label}"; controls: ${tree.items.filter((i) => i.interactive).map((i) => i.name).join(' | ')}`);
  const x = Math.round((hit.rect.x + hit.rect.w / 2) * scale);
  const y = Math.round((hit.rect.y + hit.rect.h / 2) * scale);
  adb('shell', 'input', 'tap', String(x), String(y));
}

// The flow files use the web labels (with icon glyphs); match on the part after the first space too.
const strip = (s) => s.replace(/^\S+\s+/, '');

for (const state of flow.states) {
  launch();
  let tree = await settle(`${state.name}:load`);
  for (const a of state.actions ?? []) {
    if (a.tap) {
      try { tapText(tree, a.tap, a.nth ?? 0); } catch { tapText(tree, strip(a.tap), a.nth ?? 0); }
      await sleep(600);
      tree = await settle(`${state.name}:after-tap`);
    } else if (a.wait) await sleep(a.wait);
  }
  await sleep(500);
  const base = path.join(outDir, state.name);
  fs.writeFileSync(`${base}.png`, adb('exec-out', 'screencap', '-p'));
  tree = treeNow();
  tree.meta = { device: SERIAL, variant, flowState: state.name };
  fs.writeFileSync(`${base}.tree.json`, JSON.stringify(tree, null, 2) + '\n');
  fs.writeFileSync(`${base}.ui.xml`, dump());
  console.log(state.name, tree.items.length, 'items');
}
adb('shell', 'am', 'force-stop', 'host.exp.exponent');
