// Shared helpers for the brand generator: paths, fonts, text outlining, Chrome rendering, ICO writer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');

export const BRAND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(BRAND, '..');
export const out = (...p) => path.join(BRAND, ...p);
export const rootOut = (...p) => path.join(ROOT, ...p);
export const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  return file;
};
export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const tokens = () => readJson(out('tokens.json'));

// ---- fonts (SIL OFL 1.1, from npm packages): Archivo for everything, JetBrains Mono only for typed commands ----
const fontFile = (pkg, name) => path.join(BRAND, 'node_modules', '@fontsource', pkg, 'files', name);
const FONT_FILES = {
  'archivo-500': fontFile('archivo', 'archivo-latin-500-normal.woff'),
  'archivo-700': fontFile('archivo', 'archivo-latin-700-normal.woff'),
  'archivo-900': fontFile('archivo', 'archivo-latin-900-normal.woff'),
  'mono-500': fontFile('jetbrains-mono', 'jetbrains-mono-latin-500-normal.woff'),
};
/** Type roles of tokens.json: font key and tracking (em). */
export const TYPE = {
  display: { f: 'archivo-900', track: -0.03, lh: 0.92 },
  label: { f: 'archivo-700', track: -0.01, lh: 1.2 },
  body: { f: 'archivo-500', track: 0, lh: 1.38 },
  data: { f: 'mono-500', track: 0, lh: 1.45 },
};
export const fontPath = (k) => FONT_FILES[k];
const cache = {};
export function font(key) {
  if (!cache[key]) {
    const b = fs.readFileSync(FONT_FILES[key]);
    cache[key] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }
  return cache[key];
}

/** Outline text to an SVG path d-string. Returns { d, width, ascent } at the given pixel size.
 *  anchor: 'start' | 'middle' | 'end'. tracking is in em. */
export function textPath(str, { fontKey = 'archivo-500', size = 16, x = 0, y = 0, tracking = 0, anchor = 'start' } = {}) {
  const f = font(fontKey);
  const sc = size / f.unitsPerEm;
  const glyphs = f.stringToGlyphs(str);
  let adv = 0;
  const xs = [];
  glyphs.forEach((g, i) => {
    xs.push(adv);
    adv += g.advanceWidth * sc + tracking * size;
    const nx = glyphs[i + 1];
    if (nx) adv += f.getKerningValue(g, nx) * sc;
  });
  const width = adv - tracking * size;
  const x0 = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  let d = '';
  let bb = null;
  glyphs.forEach((g, i) => {
    const p = g.getPath(x0 + xs[i], y, size);
    d += p.toPathData(2);
    const b = p.getBoundingBox();
    if (b.x2 > b.x1) bb = bb ? { x1: Math.min(bb.x1, b.x1), y1: Math.min(bb.y1, b.y1), x2: Math.max(bb.x2, b.x2), y2: Math.max(bb.y2, b.y2) } : b;
  });
  return { d, width, x0, ink: bb ?? { x1: x0, y1: y, x2: x0, y2: y } };
}
export const textEl = (str, opt, fill) => {
  const t = textPath(str, opt);
  return `<path fill="${fill}" d="${t.d}"/>`;
};
export const textWidth = (str, opt) => textPath(str, opt).width;

// ---- Chrome rendering (one browser, DevTools protocol over WebSocket; no npm dependency) ----
import { spawn } from 'node:child_process';
export function chromeBin() {
  if (process.env.CHROME) return process.env.CHROME;
  const c = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    `${os.homedir()}/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`,
  ];
  for (const b of c) if (fs.existsSync(b)) return b;
  throw new Error('No Chrome found: set CHROME=/path/to/chrome');
}
const TMP = fs.mkdtempSync(path.join(process.env.RWA_BRAND_TMP ?? os.tmpdir(), 'rwa-brand-tmp-'));
let browser = null;
async function launch() {
  if (browser) return browser;
  const profile = path.join(TMP, 'profile');
  fs.mkdirSync(profile, { recursive: true });
  const proc = spawn(
    chromeBin(),
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: 'ignore' },
  );
  const portFile = path.join(profile, 'DevToolsActivePort');
  // up to 60 s: a busy hosted runner often needs more than 10
  for (let i = 0; i < 600 && !fs.existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
  if (!fs.existsSync(portFile)) throw new Error('Chrome did not start');
  const [port] = fs.readFileSync(portFile, 'utf8').split('\n');
  const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let id = 0;
  const pend = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) {
      const { r, j } = pend.get(d.id);
      pend.delete(d.id);
      d.error ? j(new Error(d.error.message)) : r(d.result);
    } else if (d.method) for (const l of listeners) l(d);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((r, j) => {
      const i = ++id;
      pend.set(i, { r, j });
      ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  browser = { proc, ws, send, listeners };
  return browser;
}
export async function closeBrowser() {
  if (!browser) return;
  browser.ws.close();
  const exited = new Promise((r) => browser.proc.once('exit', r));
  browser.proc.kill();
  browser = null;
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  // Chrome can still be writing its profile for a moment after it exits: cleanup is best effort, never a build failure
  try {
    fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch (e) {
    console.warn(`could not remove ${TMP}: ${e.code}`);
  }
}
let n = 0;
/** Render an HTML document (string) to PNG at w x h CSS px, deviceScaleFactor = scale. */
export async function htmlToPng(html, pngFile, w, h, { scale = 1, bg = null, wait = 120 } = {}) {
  const b = await launch();
  const f = path.join(TMP, `p${n++}.html`);
  fs.writeFileSync(f, html);
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => b.send(m, p, sessionId);
  await S('Page.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
  await S('Emulation.setDefaultBackgroundColorOverride', { color: bg ? { r: parseInt(bg.slice(1, 3), 16), g: parseInt(bg.slice(3, 5), 16), b: parseInt(bg.slice(5, 7), 16), a: 1 } : { r: 0, g: 0, b: 0, a: 0 } });
  const loaded = new Promise((r) => {
    const l = (d) => {
      if (d.method === 'Page.loadEventFired' && d.sessionId === sessionId) {
        b.listeners.splice(b.listeners.indexOf(l), 1);
        r();
      }
    };
    b.listeners.push(l);
  });
  await S('Page.navigate', { url: `file://${f}` });
  await loaded;
  await new Promise((r) => setTimeout(r, wait));
  const shot = await S('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 }, captureBeyondViewport: false });
  await b.send('Target.closeTarget', { targetId });
  fs.mkdirSync(path.dirname(pngFile), { recursive: true });
  fs.writeFileSync(pngFile, Buffer.from(shot.data, 'base64'));
  fs.rmSync(f);
  return pngFile;
}
/** Load PNG files into a canvas in Chrome and return their RGBA pixels: [{ w, h, data: number[] }]. */
export async function readPixels(pngFiles) {
  const b = await launch();
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => b.send(m, p, sessionId);
  const srcs = pngFiles.map((f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`);
  const expr = `Promise.all(${JSON.stringify(srcs)}.map((s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); ok({ w: c.width, h: c.height, data: Array.from(x.getImageData(0, 0, c.width, c.height).data) }); }; i.onerror = no; i.src = s; })))`;
  const r = await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  await b.send('Target.closeTarget', { targetId });
  if (r.exceptionDetails) throw new Error(`readPixels: ${r.exceptionDetails.text}`);
  return r.result.value;
}
/** Render an SVG string to PNG at w x h CSS px (output = w*scale pixels). */
export function svgToPng(svg, pngFile, w, h, opt = {}) {
  return htmlToPng(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`, pngFile, w, h, opt);
}

// ---- ICO (PNG entries) ----
export function icoFromPngs(pngs) {
  // pngs: [{size, buf}]
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let off = 6 + 16 * pngs.length;
  const dirs = [];
  for (const p of pngs) {
    const d = Buffer.alloc(16);
    d.writeUInt8(p.size >= 256 ? 0 : p.size, 0);
    d.writeUInt8(p.size >= 256 ? 0 : p.size, 1);
    d.writeUInt16LE(1, 4);
    d.writeUInt16LE(32, 6);
    d.writeUInt32LE(p.buf.length, 8);
    d.writeUInt32LE(off, 12);
    off += p.buf.length;
    dirs.push(d);
  }
  return Buffer.concat([head, ...dirs, ...pngs.map((p) => p.buf)]);
}
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
