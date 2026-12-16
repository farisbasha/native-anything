// Captures flow states from an Expo app on an Android phone or emulator (adb), writing the same
// <state>.png + <state>.tree.json files as `rwa web capture`. Two ways to run the app, both against a Metro development bundle:
//
//   Expo Go (default):        the app runs inside Expo Go (host.exp.exponent), opened with an exp:// link.
//   Your own debug build:     RWA_APP_PACKAGE=<applicationId> RWA_APP_SCHEME=<expo scheme>: the app is a debug APK
//                             (`expo prebuild` + `gradlew assembleDebug`) that loads its bundle from Metro, opened with a deep link
//                             (<scheme>://<route>). This is what the hosted-emulator workflow (.github/workflows/expo-dev-proof.yml) runs.
//
//   ANDROID_SERIAL=<adb serial> node capture-android.mjs <flow.json> <out-dir> [label]
//
// Needs Metro running for the app, reachable at localhost:RWA_METRO_PORT (default 8091 for Expo Go, 8081 for a debug build) on the
// machine that has adb. RWA_DIST points at the built rewrite-anything (default: this repository's dist/). `type` actions map the web
// flow's CSS selector to the field's accessible name through RWA_FIELD_NAMES (JSON, selector to name). Exact name matching
// before partial matching, and the soft keyboard is closed before a state is captured.
//
// RWA_TREE=1: also ask the app's in-app tree source (src/rwa-rn-tree.ts, started by EXPO_PUBLIC_RWA_TREE=1 on Metro) for
// the host tree and write THAT as <state>.tree.json (spans, link/button roles, font sizes); the uiautomator tree is kept
// as <state>.uia.tree.json and is the fallback when the app does not answer (the tree is then marked source android-uiautomator).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.RWA_DIST ?? fileURLToPath(new URL('../../../dist', import.meta.url));
const APP = process.env.RWA_APP_PACKAGE ?? 'host.exp.exponent';
const SCHEME = process.env.RWA_APP_SCHEME;
const { uiautomatorToTree } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/structural/adapters/uiautomator.js')).href
);

const { rnTreeToTree, calibrateOrigin } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/structural/adapters/rn-tree.js')).href
);
const { startCollector } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/drivers/android/rn-tree-collector.js')).href
);
const WANT_TREE = process.env.RWA_TREE === '1';
const TREE_PORT = Number(process.env.RWA_TREE_PORT ?? '8099');

const SERIAL = process.env.ANDROID_SERIAL;
if (!SERIAL) throw new Error('set ANDROID_SERIAL to the adb serial of the phone (adb devices)');
const adb = (...a) => execFileSync('adb', ['-s', SERIAL, ...a], { maxBuffer: 64 * 1024 * 1024 });
const adbs = (...a) => adb(...a).toString();
const PORT = process.env.RWA_METRO_PORT ?? (SCHEME ? '8081' : '8091');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// web CSS selector of a field -> accessible name of the same field in the port
const FIELD_NAMES = JSON.parse(process.env.RWA_FIELD_NAMES ?? '{}');

const [, , flowFile, outDir, variant = 'faithful'] = process.argv;
const flow = JSON.parse(fs.readFileSync(flowFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const collector = WANT_TREE ? await startCollector(TREE_PORT) : null;

// `wm size` and `wm density` print "Physical ..." and, when overridden (the hosted emulator is sized to the test phone), "Override ...": the override wins.
const wm = (what) => adbs('shell', 'wm', what);
const pick = (text, re) =>
  new RegExp(`Override ${re.source}`).exec(text) ?? new RegExp(`Physical ${re.source}`).exec(text) ?? re.exec(text);
const size = pick(wm('size'), /size: (\d+)x(\d+)/)?.slice(1).map(Number);
const density = Number(pick(wm('density'), /density: (\d+)/)?.[1]);
const scale = density / 160;
const insets = adbs('shell', 'dumpsys', 'window');
const sb = /type=ITYPE_STATUS_BAR frame=\[0,0\]\[\d+,(\d+)\]/.exec(insets);
const statusBarDp = sb ? Number(sb[1]) / scale : 24;
// The app window ends where the navigation bar starts: read it from the root node of the dump.
adb('shell', 'uiautomator', 'dump', '/sdcard/rwa-ui.xml');
const appRoot = new RegExp(`package="${APP.replaceAll('.', '\\.')}"[^>]*bounds="\\[0,0\\]\\[\\d+,(\\d+)\\]"`);
const rootBottom = Number(appRoot.exec(adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml'))?.[1] ?? size[1]);
const navBarDp = (size[1] - rootBottom) / scale;
const opts = { scale, screen: { w: size[0], h: size[1] }, statusBarDp, navBarDp, packageName: APP };
console.error('device', JSON.stringify(opts));

function dump() {
  adb('shell', 'uiautomator', 'dump', '--compressed', '/sdcard/rwa-ui.xml');
  return adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml');
}
const treeNow = () => uiautomatorToTree(dump(), opts);

function launch(start = '/') {
  adb('shell', 'am', 'force-stop', APP);
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  if (collector) adb('reverse', `tcp:${TREE_PORT}`, `tcp:${TREE_PORT}`);
  if (SCHEME) {
    // own debug build: a deep link into the route (Expo Router), the bundle comes from Metro through the reversed port
    const url = `${SCHEME}://${start.replace(/^\//, '')}`;
    adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p ${APP}`);
    return;
  }
  const url = `exp://127.0.0.1:${PORT}/--${start}?__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`;
  adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p ${APP}`);
}

async function settle(label, timeoutMs = 120000) {
  const t0 = Date.now();
  let prev = '';
  let same = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(900);
    const tree = treeNow();
    const sig = JSON.stringify(tree.items.map((i) => [i.text || i.name, Math.round(i.rect.x), Math.round(i.rect.y)]));
    const hasApp = tree.items.length >= 3;
    same = hasApp && sig === prev ? same + 1 : 0;
    prev = sig;
    if (same >= 2) return tree;
  }
  throw new Error(`state "${label}" never settled (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

const norm = (s) => s.replace(/\s+/g, '');
function find(tree, label, nth, pred) {
  const exact = tree.items.filter((i) => pred(i) && norm(i.name) === norm(label));
  const partial = tree.items.filter((i) => pred(i) && i.name && norm(i.name).includes(norm(label)));
  const hit = (exact.length ? exact : partial)[nth];
  if (!hit) {
    throw new Error(
      `nothing with "${label}"; candidates: ${tree.items.filter(pred).map((i) => i.name).join(' | ')}`,
    );
  }
  return hit;
}
const center = (hit) => [Math.round((hit.rect.x + hit.rect.w / 2) * scale), Math.round((hit.rect.y + hit.rect.h / 2) * scale)];
const tapText = (tree, label, nth = 0) => adb('shell', 'input', 'tap', ...center(find(tree, label, nth, (i) => i.interactive)).map(String));

function keyboardShown() {
  return /mInputShown=true/.test(adbs('shell', 'dumpsys', 'input_method'));
}
async function hideKeyboard() {
  if (keyboardShown()) {
    adb('shell', 'input', 'keyevent', '4');
    await sleep(500);
  }
}

async function typeInto(tree, selector, text) {
  const label = FIELD_NAMES[selector];
  if (!label) throw new Error(`no field name for selector ${selector}: add it to FIELD_NAMES`);
  const hit = find(tree, label, 0, (i) => i.role === 'textbox');
  adb('shell', 'input', 'tap', ...center(hit).map(String));
  await sleep(700);
  adb('shell', 'input', 'text', text.replace(/ /g, '%s'));
  await sleep(500);
  await hideKeyboard();
}

for (const state of flow.states) {
  launch(state.start ?? '/');
  let tree = await settle(`${state.name}:load`);
  for (const a of state.actions ?? []) {
    if (a.tap) {
      tapText(tree, a.tap, a.nth ?? 0);
      await sleep(600);
      tree = await settle(`${state.name}:after-tap`);
    } else if (a.type) {
      await typeInto(tree, a.type.selector, a.type.text);
      tree = await settle(`${state.name}:after-type`);
    } else if (a.wait) await sleep(a.wait);
  }
  await hideKeyboard();
  await sleep(500);
  const base = path.join(outDir, state.name);
  fs.writeFileSync(`${base}.png`, adb('exec-out', 'screencap', '-p'));
  tree = treeNow();
  tree.meta = { device: SERIAL, variant, flowState: state.name };
  if (collector) {
    fs.writeFileSync(`${base}.uia.tree.json`, JSON.stringify(tree, null, 2) + '\n');
    try {
      const d = await collector.request(20000);
      const origin = calibrateOrigin(d, tree) ?? { x: -d.root.x, y: -d.root.y, samples: 0 };
      fs.writeFileSync(`${base}.rn-dump.json`, JSON.stringify(d, null, 2) + '\n');
      tree = rnTreeToTree(d, { ...opts, origin });
      tree.meta = { ...tree.meta, device: SERIAL, variant, flowState: state.name, originSamples: origin.samples };
    } catch (e) {
      console.error(`${state.name}: no in-app tree (${e.message}); using uiautomator`);
    }
  }
  fs.writeFileSync(`${base}.tree.json`, JSON.stringify(tree, null, 2) + '\n');
  fs.writeFileSync(`${base}.ui.xml`, dump());
  console.log(state.name, tree.items.length, 'items');
}
adb('shell', 'am', 'force-stop', APP);
await collector?.close();
