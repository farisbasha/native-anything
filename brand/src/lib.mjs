// Shared helpers for the brand build: paths, files, tokens, and one headless Chrome driven over the DevTools protocol
// (no npm browser dependency). Posters are HTML set in the brand fonts and screenshotted; nothing is outlined by hand.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
export const fontUrl = (file) => pathToFileURL(out(file)).href;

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
  // The DevTools connection uses the global WebSocket (Node 22+). Check before Chrome starts, so a missing one never
  // leaves a Chrome child holding the process open.
  if (typeof WebSocket === 'undefined') throw new Error('the brand build needs Node 22 or later (global WebSocket)');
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

/** Runs in the page. Returns a list of layout problems (strings). */
const PROBE = function probe(W, H) {
  const P = [];
  const name = (e) => e.dataset.box || e.textContent.trim().slice(0, 40) || e.tagName;
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) P.push(`outside the canvas: "${name(e)}"`);
    const textual = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    if (textual && (e.scrollWidth > e.clientWidth + 1 || (cs.overflow !== 'visible' && e.scrollHeight > e.clientHeight + 1))) P.push(`text overflows its box: "${name(e)}"`);
  }
  // anything drawn outside the marked box that holds it (content spilling out of a block)
  for (const e of document.querySelectorAll('[data-box] *')) {
    const box = e.parentElement.closest('[data-box]');
    const r = e.getBoundingClientRect();
    const o = box.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(e).position === 'absolute') continue;
    if (r.left < o.left - 1 || r.top < o.top - 1 || r.right > o.right + 1 || r.bottom > o.bottom + 1) P.push(`spills out of "${box.dataset.box}": ${e.tagName.toLowerCase()} "${name(e)}"`);
  }
  const boxes = [...document.querySelectorAll('[data-box]')].map((e) => ({ e, r: e.getBoundingClientRect() }));
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r;
      const b = boxes[j].r;
      if (boxes[i].e.contains(boxes[j].e) || boxes[j].e.contains(boxes[i].e)) continue;
      if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) P.push(`overlap: "${name(boxes[i].e)}" and "${name(boxes[j].e)}"`);
    }
  // TRADEMARKS.md rule 4: a third-party logo is never larger than our mark on the same canvas (height and area of the ink)
  const mark = document.querySelector('[data-box=lockup] g');
  if (mark) {
    const m = mark.getBoundingClientRect();
    for (const t of document.querySelectorAll('svg.tl')) {
      const r = t.getBoundingClientRect();
      if (r.height > m.height + 0.5 || r.width * r.height > m.width * m.height * 1.02) P.push(`a third-party logo is larger than our mark: "${t.getAttribute('aria-label')}"`);
    }
  }
  return [...new Set(P)];
}.toString();
/** Throws when any poster reported a layout problem (a list of "file: problem" strings): the build must not pass with one. */
export function assertNoLayoutProblems(layout) {
  if (layout.length) throw new Error(`layout problems (text overflowing its box, outside the canvas, or overlapping):\n${layout.join('\n')}`);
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
  await S('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  await new Promise((r) => setTimeout(r, wait));
  // Layout probe: text that overflows its box, boxes outside the canvas, and boxes marked data-box that overlap.
  const pr = await S('Runtime.evaluate', { expression: `(${PROBE})(${w}, ${h})`, returnByValue: true });
  const probe = pr.result?.value ?? [];
  const shot = await S('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 }, captureBeyondViewport: false });
  await b.send('Target.closeTarget', { targetId });
  fs.mkdirSync(path.dirname(pngFile), { recursive: true });
  fs.writeFileSync(pngFile, Buffer.from(shot.data, 'base64'));
  fs.rmSync(f);
  return { file: pngFile, problems: probe };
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
