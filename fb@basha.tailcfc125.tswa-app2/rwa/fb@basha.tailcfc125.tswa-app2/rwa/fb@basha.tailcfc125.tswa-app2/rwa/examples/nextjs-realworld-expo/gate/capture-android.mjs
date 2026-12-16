// Captures flow states from the Expo app running in Expo Go on a phone (adb), writing the same
// <state>.png + <state>.tree.json files as `rwa web capture`.
//
//   ANDROID_SERIAL=<adb serial> node capture-android.mjs <flow.json> <out-dir> [label]
//
// Needs Metro running (gate/metro.sh, reachable at localhost:RWA_METRO_PORT (default 8088) on the machine that has
// adb), the API reachable at localhost:RWA_API_PORT (default 18092) the same way, and Expo Go installed.
// RWA_DIST points at the built rewrite-anything (default: this repository's dist/). Experimental, example-only tooling.
// Flow differences from the web driver: `goto` is an Expo Router deep link (the web locale segment /en is dropped, the
// "@" of /profile/@name is kept), and `type` maps the web field selector to the field's accessible name below.
// Every state starts logged out: the launch link carries ?rwa_reset=1, which test builds read to clear the session.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.RWA_DIST ?? fileURLToPath(new URL('../../../dist', import.meta.url));
const { uiautomatorToTree } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/structural/adapters/uiautomator.js')).href
);

const SERIAL = process.env.ANDROID_SERIAL;
if (!SERIAL) throw new Error('set ANDROID_SERIAL to the adb serial of the phone (adb devices)');
const adb = (...a) => execFileSync('adb', ['-s', SERIAL, ...a], { maxBuffer: 64 * 1024 * 1024 });
const adbs = (...a) => adb(...a).toString();
const PORT = process.env.RWA_METRO_PORT ?? '8088';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// web CSS selector of a field -> accessible name of the same field in the port
const FIELD_NAMES = { 'input[name=email]': 'Email', 'input[name=password]': 'Password' };
const READY_TEXT = process.env.RWA_READY_TEXT ?? 'conduit';
const API_PORT = process.env.RWA_API_PORT ?? '18092';

const [, , flowFile, outDir, variant = 'faithful'] = process.argv;
const flow = JSON.parse(fs.readFileSync(flowFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const size = /(\d+)x(\d+)/
  .exec(adbs('shell', 'wm', 'size'))
  ?.slice(1)
  .map(Number);
const density = Number(/(\d+)/.exec(adbs('shell', 'wm', 'density'))?.[1]);
const scale = density / 160;
const insets = adbs('shell', 'dumpsys', 'window');
const sb = /type=ITYPE_STATUS_BAR frame=\[0,0\]\[\d+,(\d+)\]/.exec(insets);
const statusBarDp = sb ? Number(sb[1]) / scale : 24;
// The app window ends where the navigation bar starts: read it from the root node of the dump.
adb('shell', 'uiautomator', 'dump', '/sdcard/rwa-ui.xml');
const rootBottom = Number(
  /package="host\.exp\.exponent"[^>]*bounds="\[0,0\]\[\d+,(\d+)\]"/.exec(
    adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml'),
  )?.[1] ?? size[1],
);
const navBarDp = (size[1] - rootBottom) / scale;
const opts = {
  scale,
  screen: { w: size[0], h: size[1] },
  statusBarDp,
  navBarDp,
  packageName: 'host.exp.exponent',
};
console.error('device', JSON.stringify(opts));

// RWA_COMPRESSED=1 drops views that are not important for accessibility (decorative texts hidden on purpose).
const DUMP_FLAGS = process.env.RWA_COMPRESSED === '1' ? ['--compressed'] : [];
function dump() {
  adb('shell', 'uiautomator', 'dump', ...DUMP_FLAGS, '/sdcard/rwa-ui.xml');
  return adbs('exec-out', 'cat', '/sdcard/rwa-ui.xml');
}
const treeNow = () => uiautomatorToTree(dump(), opts);

const FLAGS = '__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1';
/** `/en/article/x?tag=a` (web) -> `exp://.../--/article/x?tag=a` (Expo Router deep link). */
function deepLink(webPath, reset) {
  const p = webPath.replace(/^\/en(?=\/|\?|$)/, '').replace(/^\//, '');
  const [route, query = ''] = p.split('?');
  const q = [query, reset ? 'rwa_reset=1' : '', FLAGS].filter(Boolean).join('&');
  return `exp://127.0.0.1:${PORT}${route || query ? `/--/${route}` : ''}?${q}`;
}
function open(url) {
  adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p host.exp.exponent`);
}
function launch(start) {
  adb('shell', 'am', 'force-stop', 'host.exp.exponent');
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  adb('reverse', `tcp:${API_PORT}`, `tcp:${API_PORT}`);
  open(deepLink(start, true));
}

async function settle(label, timeoutMs = 120000) {
  const t0 = Date.now();
  let prev = '';
  let same = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(900);
    const tree = treeNow();
    const sig = JSON.stringify(
      tree.items.map((i) => [i.text || i.name, Math.round(i.rect.x), Math.round(i.rect.y)]),
    );
    // The Expo Go loading screen also has a few stable texts: wait until a text of the app itself is on screen.
    const hasApp = tree.items.length >= 3 && tree.items.some((i) => (i.text || i.name) === READY_TEXT);
    same = hasApp && sig === prev ? same + 1 : 0;
    prev = sig;
    if (same >= 3) return tree;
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
      `nothing with "${label}"; candidates: ${tree.items
        .filter(pred)
        .map((i) => i.name)
        .join(' | ')}`,
    );
  }
  return hit;
}
const center = (hit) => [
  Math.round((hit.rect.x + hit.rect.w / 2) * scale),
  Math.round((hit.rect.y + hit.rect.h / 2) * scale),
];
const tapText = (tree, label, nth = 0) =>
  adb('shell', 'input', 'tap', ...center(find(tree, label, nth, (i) => i.interactive)).map(String));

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
  launch(flow.start ?? '/en');
  let tree = await settle(`${state.name}:load`);
  for (const a of state.actions ?? []) {
    if (a.tap) {
      tapText(tree, a.tap, a.nth ?? 0);
      await sleep(600);
      tree = await settle(`${state.name}:after-tap`);
    } else if (a.type) {
      await typeInto(tree, a.type.selector, a.type.text);
      tree = await settle(`${state.name}:after-type`);
    } else if (a.goto) {
      open(deepLink(a.goto, false));
      await sleep(800);
      tree = await settle(`${state.name}:after-goto`);
    } else if (a.wait) await sleep(a.wait);
  }
  await hideKeyboard();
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
