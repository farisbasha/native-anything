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
// A state that cannot be reached is written down as <state>.failed.json, the other states are still captured and the exit code is 1: it has no
// tree, so `rwa web compare` fails it. Files of an earlier capture are removed first. In your own debug build every state starts with
// empty app storage (`pm clear`, only ever your own package), like the fresh browser profile of the web side; RWA_KEEP_DATA=1 turns that off.
// Expo Go is never cleared: it holds other projects. `scroll` and `blur` need RWA_TREE=1 (they are done inside the app).
//
// RWA_TREE=1: also ask the app's in-app tree source (src/rwa-rn-tree.ts, started by EXPO_PUBLIC_RWA_TREE=1 on Metro) for
// the host tree and write THAT as <state>.tree.json (spans, link/button roles, font sizes); the uiautomator tree is kept
// as <state>.uia.tree.json. When the app does not answer the state fails: a tree that can say less is not a quiet replacement.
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
const { planTap, planReveal } = await import(pathToFileURL(path.join(dist, 'src/modes/app/drivers/android/flow-target.js')).href);
// The web window of the run (`web.device` in ci.json): a field is centred in the same area the web driver centres it in. An edge-to-edge
// app's window also covers the gesture area, which the web window leaves out (hosted emulator: 856 dp window, 808 dp web window).
const { PROFILES: WEB_PROFILES } = await import(pathToFileURL(path.join(dist, 'src/modes/app/drivers/web/capture.js')).href);
const WEB_HEIGHT = WEB_PROFILES[process.env.RWA_WEB_DEVICE ?? '']?.height;
const { launchRoutes, opensVerdict } = await import(
  pathToFileURL(path.join(dist, 'src/modes/app/drivers/android/launch-check.js')).href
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
// The web capture waits for the page's own timeouts of up to 5 s (TIMER_WAIT_MS in the web driver). Here the app's timers cannot be seen,
// so a state is captured no sooner than this after its last action or its launch: 5 s plus the time the app takes to answer.
const TIMER_WAIT_MS = Number(process.env.RWA_TIMER_WAIT_MS ?? '6500');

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
const appRoot = new RegExp(`package="${APP.replaceAll('.', '\\.')}"[^>]*bounds="\\[0,0\\]\\[\\d+,(\\d+)\\]"`);
const rootBottom = Number(appRoot.exec(dump())?.[1] ?? size[1]);
const navBarDp = (size[1] - rootBottom) / scale;
const opts = { scale, screen: { w: size[0], h: size[1] }, statusBarDp, navBarDp, packageName: APP };
console.error('device', JSON.stringify(opts));

function dump() {
  // When uiautomator cannot read the screen ("null root node", common while an app starts) it writes nothing, and the file of the
  // previous dump would be read as this one: a stale screen. Remove it first; no file is an empty screen.
  adb('shell', 'rm', '-f', '/sdcard/rwa-ui.xml');
  try {
    adb('shell', 'uiautomator', 'dump', '--compressed', '/sdcard/rwa-ui.xml');
  } catch {}
  const xml = adbs('exec-out', 'sh', '-c', 'cat /sdcard/rwa-ui.xml 2>/dev/null || true');
  return xml.includes('<hierarchy') ? xml : '<?xml version="1.0"?><hierarchy rotation="0"></hierarchy>';
}
const treeNow = () => uiautomatorToTree(dump(), opts);

/** The tree the app declares (in-app tree source), placed on the screen like the captured tree. */
async function inAppTree() {
  const uia = treeNow();
  const d = await collector.request(20000);
  const origin = calibrateOrigin(d, uia) ?? { x: -d.root.x, y: -d.root.y, samples: 0 };
  return rnTreeToTree(d, { ...opts, origin });
}

async function launch(start = '/') {
  adb('shell', 'am', 'force-stop', APP);
  if (SCHEME && process.env.RWA_KEEP_DATA !== '1') adb('shell', 'pm', 'clear', APP);
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  if (collector) adb('reverse', `tcp:${TREE_PORT}`, `tcp:${TREE_PORT}`);
  if (SCHEME) {
    // own debug build: a deep link into the route (Expo Router), the bundle comes from Metro through the reversed port
    const url = `${SCHEME}://${start.replace(/^\//, '')}`;
    // Right after `pm clear` the start is sometimes dropped and the launcher stays in front (seen in hosted runs): start again until the
    // app is in front, at most three times.
    for (let i = 0; i < 3; i++) {
      adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p ${APP}`);
      for (let t = 0; t < 20; t++) {
        await sleep(500);
        if (focused().startsWith(`${APP}/`)) return;
      }
      console.error(`start ${i + 1}: ${APP} is not in front (${focused()}), starting again`);
    }
    return;
  }
  const url = `exp://127.0.0.1:${PORT}/--${start}?__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`;
  adb('shell', `am start -a android.intent.action.VIEW -d '${url}' -p ${APP}`);
}

async function answers() {
  try {
    await collector.request(4000);
    return true;
  } catch {
    return false;
  }
}

/** What is in front: the window with the focus. */
const focused = () => {
  // "mCurrentFocus=Window{4c1d u0 com.app/.MainActivity}", or the focused app while a window changes
  const w = adbs('shell', 'dumpsys', 'window');
  return /mCurrentFocus=Window\{[^}]*?\s(\S+)\}/.exec(w)?.[1] ?? /mFocusedApp=.*?\s([\w.]+\/[\w.$]+)/.exec(w)?.[1] ?? 'unknown';
};

async function settle(label, timeoutMs = 120000) {
  const t0 = Date.now();
  let prev = '';
  let same = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(900);
    const tree = treeNow();
    const sig = JSON.stringify(tree.items.map((i) => [i.text || i.name, Math.round(i.rect.x), Math.round(i.rect.y)]));
    // A splash screen has nodes too: with the in-app tree, the app is there when it answers (the first launch after `pm clear`
    // loads the bundle from Metro and can take a minute).
    const hasApp = tree.items.length >= 3 && (!collector || (await answers()));
    same = hasApp && sig === prev ? same + 1 : 0;
    prev = sig;
    if (same >= 2) return tree;
  }
  throw new Error(`state "${label}" never settled (${((Date.now() - t0) / 1000).toFixed(0)} s, in front: ${focused()})`);
}

// React Native joins the texts of a pressable with ", " in its accessible name; the web joins them with a space.
const norm = (s) => s.replace(/,\s+/g, ' ').replace(/\s+/g, '');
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
/**
 * A tap by accessible name, as the web driver clicks: on the control the app declares (the in-app tree, when it runs; uiautomator otherwise,
 * which does not call a pressable Text clickable), scrolled into view first with a swipe, as a person would.
 */
async function tapName(label, nth = 0) {
  const plan = await reach(label, nth, (items) => items);
  adb('shell', 'input', 'tap', ...plan.tap.map(String));
}

/** The control with this name, scrolled into view: its tap point, and the item. `pick` narrows the items (fields only for typing). */
async function reach(label, nth, pick) {
  for (let tries = 0; tries < 12; tries++) {
    const tree = collector ? await inAppTree() : treeNow();
    const visible = { top: tree.contentTop, bottom: tree.contentBottom, scale };
    let plan = planTap(pick(tree.items), label, nth, visible);
    let items = tree.items;
    if ('error' in plan && collector) {
      const uia = treeNow();
      const p2 = planTap(pick(uia.items), label, nth, { top: uia.contentTop, bottom: uia.contentBottom, scale });
      if (!('error' in p2)) {
        plan = p2;
        items = uia.items;
      }
    }
    if ('error' in plan) throw new Error(plan.error);
    if ('tap' in plan) return { ...plan, items };
    // a swipe over the middle of the app area, 40 % of its height: down = the content moves up
    const x = Math.round(size[0] / 2);
    const top = Math.round((visible.top + (visible.bottom - visible.top) * 0.3) * scale);
    const bottom = Math.round((visible.top + (visible.bottom - visible.top) * 0.7) * scale);
    const [from, to] = plan.scroll === 'down' ? [bottom, top] : [top, bottom];
    adb('shell', 'input', 'swipe', String(x), String(from), String(x), String(to), '600');
    await settle(`scroll to ${label}`);
  }
  throw new Error(`"${label}" did not come into view after 12 scrolls`);
}

function keyboardShown() {
  return /mInputShown=true/.test(adbs('shell', 'dumpsys', 'input_method'));
}
async function hideKeyboard() {
  // Back hides the keyboard, but when the keyboard is already on its way out, Back reaches the app and a root screen closes. With the
  // in-app tree the app dismisses its own keyboard instead.
  if (collector) {
    if (keyboardShown()) await collector.command({ blur: true }, 20000);
    return;
  }
  if (keyboardShown()) {
    adb('shell', 'input', 'keyevent', '4');
    await sleep(500);
  }
}

/** `input text` types printable ASCII only; the string goes through the phone's shell, so it is quoted. */
function shellText(text) {
  if (!/^[\x20-\x7e]+$/.test(text) || text.includes('%s')) throw new Error(`cannot type ${JSON.stringify(text)}: printable ASCII only`);
  return `'${text.replaceAll("'", `'\\''`).replaceAll(' ', '%s')}'`;
}

async function typeInto(tree, selector, text) {
  const label = FIELD_NAMES[selector];
  if (!label) throw new Error(`no field name for selector ${selector}: add it to FIELD_NAMES`);
  // brought into view first as the web driver's focus() does (centred, only when not fully visible), so both sides type with the
  // field at the same place; without the in-app tree, swiped into view as a tap is
  if (collector) {
    const now = await inAppTree();
    const f = find(now, label, 0, (i) => i.role === 'textbox');
    const bottom = WEB_HEIGHT ? Math.min(now.contentBottom, now.contentTop + WEB_HEIGHT) : now.contentBottom;
    const dy = planReveal(f.rect, { top: now.contentTop, bottom, scale });
    if (dy) {
      await collector.command({ scrollBy: dy }, 20000);
      await settle(`reveal ${label}`);
    }
  }
  const plan = await reach(label, 0, (items) => items.filter((i) => i.role === 'textbox'));
  const hit = find(treeNow(), label, 0, (i) => i.role === 'textbox');
  adb('shell', 'input', 'tap', ...plan.tap.map(String));
  await sleep(700);
  // the web side sets the value: what was in the field goes first
  const old = hit.text?.length ?? 0;
  if (old) adb('shell', 'input', 'keyevent', '123', ...Array(old + 1).fill('67'));
  adb('shell', `input text ${shellText(text)}`);
  // typing is key events, which take the device out of touch mode; the next launch would then give focus to a scroll view and scroll
  // the page. A tap on the field just typed into brings touch mode back and changes nothing else.
  adb('shell', 'input', 'tap', ...plan.tap.map(String));
  await sleep(500);
  await hideKeyboard();
}

/**
 * A TextInput without a `value` prop (uncontrolled) keeps what was typed in the native view, where the in-app tree cannot read it. The
 * screen can: take the text of the field from the UI dump. An empty field shows its placeholder there, which is not a value.
 */
function fieldTexts(tree, uia) {
  const inside = (a, b) => {
    const x = a.rect.x + a.rect.w / 2;
    const y = a.rect.y + a.rect.h / 2;
    return x >= b.rect.x && x <= b.rect.x + b.rect.w && y >= b.rect.y && y <= b.rect.y + b.rect.h;
  };
  for (const it of tree.items) {
    const l = it.look;
    if (it.role !== 'textbox' || !l || l.value !== '') continue;
    const on = uia.items.find((u) => u.role === 'textbox' && u.text && (inside(u, it) || inside(it, u)));
    if (!on || on.text === l.placeholder?.text) continue;
    l.value = on.text;
    l.valueFrom = 'screen';
    if (l.runs?.[0]) l.runs[0].text = on.text;
    it.text = on.text;
  }
}

async function captureState(state, dir = outDir) {
  adbs('logcat', '-c');
  // A cold launch right after `pm clear` sometimes stays on the splash screen and drops the deep link: that is the launcher, not the
  // port, so a launch that never comes up is tried once more. It is recorded in the tree (`launches`). A port that never loads still fails.
  let tree;
  let launches = 0;
  let actedAt = Date.now();
  for (;;) {
    launches++;
    actedAt = Date.now();
    await launch(state.start ?? '/');
    try {
      tree = await settle(`${state.name}:load`, 90000);
      break;
    } catch (e) {
      if (launches >= 2) throw e;
      console.error(`${state.name}: the launch did not come up (${e.message}), launching again`);
    }
  }
  for (const a of state.actions ?? []) {
    actedAt = Date.now();
    if (a.tap) {
      await tapName(a.tap, a.nth ?? 0);
      await sleep(600);
      tree = await settle(`${state.name}:after-tap`);
    } else if (a.type) {
      await typeInto(tree, a.type.selector, a.type.text);
      tree = await settle(`${state.name}:after-type`);
    } else if ('scroll' in a || a.blur) {
      if (!collector) throw new Error('scroll and blur need the in-app tree (RWA_TREE=1)');
      await collector.command(a.blur ? { blur: true } : { scroll: a.scroll }, 20000);
      tree = await settle(`${state.name}:after-${a.blur ? 'blur' : 'scroll'}`);
    } else if (a.wait) await sleep(a.wait);
    else throw new Error(`unknown action ${JSON.stringify(a)}`);
  }
  const left = actedAt + TIMER_WAIT_MS - Date.now();
  if (left > 0) {
    await sleep(left);
    tree = await settle(`${state.name}:after-timers`);
  }
  await hideKeyboard();
  await sleep(500);
  const base = path.join(dir, state.name);
  const timing = { sinceActionMs: Date.now() - actedAt, timerWaitMs: TIMER_WAIT_MS };
  fs.writeFileSync(`${base}.png`, adb('exec-out', 'screencap', '-p'));
  tree = treeNow();
  tree.meta = { device: SERIAL, variant, flowState: state.name, launches, ...timing };
  if (collector) {
    fs.writeFileSync(`${base}.uia.tree.json`, JSON.stringify(tree, null, 2) + '\n');
    const uia = tree;
    const d = await collector.request(20000);
    const origin = calibrateOrigin(d, tree) ?? { x: -d.root.x, y: -d.root.y, samples: 0 };
    fs.writeFileSync(`${base}.rn-dump.json`, JSON.stringify(d, null, 2) + '\n');
    tree = rnTreeToTree(d, { ...opts, origin });
    fieldTexts(tree, uia);
    tree.meta = { ...tree.meta, device: SERIAL, variant, flowState: state.name, originSamples: origin.samples, launches, ...timing };
  }
  fs.writeFileSync(`${base}.tree.json`, JSON.stringify(tree, null, 2) + '\n');
  fs.writeFileSync(`${base}.ui.xml`, dump());
  console.log(state.name, tree.items.length, 'items');
}

// Warm-up: the first launches after an install were the ones that hung on the splash screen (three hosted runs, always the second launch
// of the first pass). Two launches of the start page before the first state; nothing is captured and their outcome is only logged.
if (SCHEME && collector) {
  for (let i = 1; i <= 2; i++) {
    await launch(flow.start ?? '/');
    try {
      await settle(`warm-up ${i}`, 180000);
      console.log(`warm-up ${i}: up`);
    } catch (e) {
      console.error(`warm-up ${i}: ${e.message}`);
    }
  }
}

// The porter's launch step (RWA_LAUNCH_ONLY=1): open every route the flow starts from, take a screenshot, say whether it opened. No
// action, no tree file, nothing to compare: what the porter sees is its own port.
/** The launch tables, written after every route and state so that a run stopped by its time limit still has them. */
function writeLaunch(rows, states) {
  fs.writeFileSync(path.join(outDir, 'opens.json'), `${JSON.stringify(rows, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'states.json'), `${JSON.stringify(states, null, 2)}\n`);
  fs.writeFileSync(
    path.join(outDir, 'opens.md'),
    `| Route | Opens | Screenshot |\n|---|---|---|\n${rows.map((r) => `| \`${r.route}\` | ${r.opens ? 'yes' : `no: ${r.reason}`} | ${r.screenshot} |`).join('\n')}\n\n| State | Reached | Screenshot |\n|---|---|---|\n${states.map((r) => `| ${r.state} | ${r.reached ? 'yes' : `no: ${r.reason}`} | ${r.screenshot} |`).join('\n')}\n`,
  );
}

if (process.env.RWA_LAUNCH_ONLY === '1') {
  const rows = [];
  const states = [];
  for (const route of launchRoutes(flow)) {
    const slug = route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'root';
    adbs('logcat', '-c');
    let settled = false;
    let texts = [];
    for (let i = 0; i < 2 && !settled; i++) {
      await launch(route);
      try {
        const t = await settle(`launch ${route}`, 90000);
        settled = true;
        texts = t.items.map((x) => x.text || x.name).filter(Boolean);
      } catch {}
    }
    fs.writeFileSync(path.join(outDir, `${slug}.png`), adb('exec-out', 'screencap', '-p'));
    const log = adbs('logcat', '-d', '-t', '400', '*:E');
    const v = opensVerdict({ settled, texts, log });
    rows.push({ route, screenshot: `${slug}.png`, ...v });
    console.log(`${route}: opens ${v.opens ? 'yes' : `no (${v.reason})`}`);
    writeLaunch(rows, []);
  }
  // then every registered state, reached by its actions: a screenshot and reached yes/no, no tree is kept
  const tmp = fs.mkdtempSync(path.join(outDir, '.states-'));
  for (const state of flow.states) {
    let reached = true;
    let reason;
    // a state whose route did not open is not tried: it cannot be reached, and trying costs two launches
    const route = rows.find((r) => r.route === (state.start ?? flow.start ?? '/'));
    if (route && !route.opens) {
      states.push({ state: state.name, reached: false, reason: `its route ${route.route} does not open`, screenshot: route.screenshot });
      writeLaunch(rows, states);
      continue;
    }
    try {
      await captureState({ ...state }, tmp);
    } catch (e) {
      reached = false;
      reason = e.message.split('\n')[0];
      try {
        fs.writeFileSync(path.join(tmp, `${state.name}.png`), adb('exec-out', 'screencap', '-p'));
      } catch {}
    }
    if (fs.existsSync(path.join(tmp, `${state.name}.png`))) fs.copyFileSync(path.join(tmp, `${state.name}.png`), path.join(outDir, `state-${state.name}.png`));
    states.push({ state: state.name, reached, ...(reason ? { reason } : {}), screenshot: `state-${state.name}.png` });
    console.log(`state ${state.name}: reached ${reached ? 'yes' : `no (${reason})`}`);
    writeLaunch(rows, states);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  writeLaunch(rows, states);
  adb('shell', 'am', 'force-stop', APP);
  await collector?.close();
  process.exit(rows.every((r) => r.opens) && states.every((r) => r.reached) ? 0 : 1);
}

const failed = [];
for (const state of flow.states) {
  const base = path.join(outDir, state.name);
  for (const ext of ['png', 'tree.json', 'uia.tree.json', 'rn-dump.json', 'ui.xml', 'failed.json', 'failed.png', 'failed.ui.xml', 'failed.log']) fs.rmSync(`${base}.${ext}`, { force: true });
  try {
    await captureState(state);
  } catch (e) {
    failed.push(state.name);
    // what is on the screen explains the failure; a name of its own, so nothing takes it for a capture of the state
    try {
      fs.writeFileSync(`${base}.failed.png`, adb('exec-out', 'screencap', '-p'));
      fs.writeFileSync(`${base}.failed.ui.xml`, dump());
      // the app's own errors and crashes of the last minute
      fs.writeFileSync(`${base}.failed.log`, adbs('logcat', '-d', '-t', '400', '*:W'));
    } catch {}
    fs.rmSync(`${base}.png`, { force: true });
    fs.rmSync(`${base}.tree.json`, { force: true });
    fs.writeFileSync(`${base}.failed.json`, `${JSON.stringify({ state: state.name, error: e.message }, null, 2)}\n`);
    console.error(`NOT captured: ${state.name}: ${e.message}`);
  }
}
if (failed.length) {
  console.error(`${failed.length} state(s) not captured: ${failed.join(', ')}. A comparison fails them.`);
  process.exitCode = 1;
}
adb('shell', 'am', 'force-stop', APP);
await collector?.close();
