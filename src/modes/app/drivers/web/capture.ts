import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { type ElementTree, TREE_SCHEMA, type TreeItem } from '../../structural/types.js';
import { type CdpConnection, spawnChrome } from './cdp.js';
import { EXTRACT_TREE_SCRIPT } from './page-script.js';

export interface DeviceProfile {
  /** Viewport in CSS px (dp on a phone). */
  width: number;
  height: number;
  /** Device pixel ratio (physical pixels per CSS px). */
  scale: number;
  mobile?: boolean;
  userAgent?: string;
}

/**
 * Viewport = the area an app draws in, in dp: the screen minus status bar and (3-button) navigation
 * bar. `galaxy-a22-5g` is the SM-A226B test phone: 1080x2408 px at 450 dpi = 384 dp wide, 65 px
 * status bar and a 200 px navigation bar, so 762 dp of content.
 */
export const PROFILES: Record<string, DeviceProfile> = {
  'galaxy-a22-5g': { width: 384, height: 762, scale: 2.8125, mobile: true },
  /**
   * The hosted Android emulator of `expo-dev-proof.yml` (API 34, pixel_2 profile set to 1080x2408 px at 450 dpi, gesture navigation):
   * 856.2 dp tall, a 24.2 dp status bar and a 24.2 dp gesture inset, so 807.8 dp between the insets (measured on the seventh sample's
   * dump: the port's safe-area root is 807.8 dp). A web original captured at the A22's 762 dp puts everything that is centred or
   * anchored to the bottom 23 to 46 dp away from a faithful port on this emulator.
   */
  'android-emulator-34': { width: 384, height: 808, scale: 2.8125, mobile: true },
  'iphone-16': { width: 393, height: 852, scale: 3, mobile: true },
  /** A laptop window: 1280 x 900 CSS px, 1x, no touch emulation. For web-to-web pairs, where both sides run in this browser. */
  'desktop-1280': { width: 1280, height: 900, scale: 1, mobile: false },
};

export interface Determinism {
  /** Frozen clock, ISO string. */
  now: string;
  /** Seed for Math.random (mulberry32); the port must use the same generator. */
  seed: number;
  /** IANA zone, e.g. `UTC`. */
  timezone: string;
  locale: string;
  /** Extra CSS injected into every page (font override, hidden scrollbars). */
  css?: string;
  /** What `prefers-color-scheme` answers. Default light. */
  colorScheme?: 'light' | 'dark';
  /**
   * `frozen` (default): every reading of the clock gives `now`. `running`: the clock starts at `now` when the page loads and then
   * runs at real speed. For pages whose script animations time themselves with `Date.now()` (jQuery `fadeIn`, `slideUp`,
   * `animate`): with a frozen clock they never end and the capture shows a state no person sees.
   */
  clock?: 'frozen' | 'running';
}

export const DEFAULT_DETERMINISM: Determinism = {
  now: '2026-03-02T09:00:00.000Z',
  seed: 20260302,
  timezone: 'UTC',
  locale: 'en-US',
};

const FREEZE_CSS =
  '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}';

/**
 * The longest timeout a capture waits for after a load or an action (web: the timeouts the page set; Android: the time since the action).
 * The native capture needs several seconds to settle, so a shorter-lived toast or flash message is on the web capture only unless the web
 * side waits too. What lives shorter than this after an action is therefore not compared.
 */
export const TIMER_WAIT_MS = 5000;
/** How long a page must set no new short timeout before a capture is taken. */
const TIMER_WATCH_MS = 500;

/** The page-side shim: frozen Date and a seeded Math.random. Exported so ports can mirror it. */
export const determinismScript = (d: Determinism): string => `(() => {
  const base = new Date(${JSON.stringify(d.now)}).getTime();
  const RealDate = Date;
  const running = ${JSON.stringify(d.clock === 'running')};
  const start = RealDate.now();
  const now = running ? () => base + (RealDate.now() - start) : () => base;
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(now()); else super(...a); }
    static now() { return now(); }
  }
  window.Date = FixedDate;
  if (window.performance && !running) { const t0 = performance.now(); performance.now = () => t0; }
  // Timeouts of up to TIMER_WAIT_MS that the page sets (a toast removed after 3.2 s) are tracked, so \`settle\` waits for them: a native
  // capture cannot be taken inside such a timer, so both sides are captured after it. setInterval and longer timeouts are not waited for.
  const realSet = window.setTimeout, realClear = window.clearTimeout;
  if (typeof realSet === 'function') {
    const due = new Map();
    window.setTimeout = function (fn, ms, ...args) {
      const delay = Number(ms) || 0;
      if (typeof fn !== 'function' || delay <= 0 || delay > ${TIMER_WAIT_MS}) return realSet.call(window, fn, ms, ...args);
      const id = realSet.call(window, function () { due.delete(id); return fn.apply(this, arguments); }, ms, ...args);
      due.set(id, RealDate.now() + delay);
      return id;
    };
    window.clearTimeout = function (id) { due.delete(id); return realClear.call(window, id); };
    window.__rwaTimersDue = () => { let last = 0; for (const t of due.values()) last = Math.max(last, t); return last ? Math.max(0, last - RealDate.now()) : 0; };
    window.__rwaSleep = (ms) => new Promise((r) => realSet.call(window, r, ms));
    window.__rwaNow = () => RealDate.now();
  }
  const seed0 = ${d.seed >>> 0};
  let s = seed0;
  window.__rwaReseed = () => { s = seed0; };
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
})();`;

export function findChrome(): string {
  const candidates = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((x): x is string => Boolean(x));
  const hit = candidates.find((c) => fs.existsSync(c));
  if (!hit) throw new Error('Chrome not found. Install Chrome/Chromium or set CHROME_BIN.');
  return hit;
}

export interface WebSessionOptions {
  profile: DeviceProfile;
  determinism?: Determinism | false;
  /** Private profile dir. Defaults to a fresh temp dir that is removed on close. */
  userDataDir?: string;
  chromeBin?: string;
}

/** A console error or an uncaught exception, as the page reported it. */
export interface PageMessage {
  kind: 'exception' | 'console-error';
  text: string;
}

/** A JavaScript dialog the page opened (`alert`, `confirm`, `prompt`, `beforeunload`), in order. */
export interface PageDialog {
  type: string;
  message: string;
}

interface NavigationWatch {
  started: boolean;
  loaded: boolean;
  offs: (() => void)[];
}

/** What Chrome answers to an evaluation that a page load interrupted. */
const NAVIGATED =
  /navigated or closed|Execution context was destroyed|Cannot find context with specified id/i;

export class WebSession {
  private readonly messages: PageMessage[] = [];
  private readonly dialogs: PageDialog[] = [];

  private constructor(
    readonly cdp: CdpConnection,
    private readonly kill: () => Promise<void>,
    readonly sessionId: string,
    readonly opts: WebSessionOptions,
  ) {}

  /**
   * Starts Chrome and attaches to its page. A cold Chrome on a loaded CI runner can miss the first
   * `Target.getTargets` (seen as "timed out after 30000 ms"), so the start is tried twice and the first
   * connect waits longer on CI. On failure the message carries the tail of Chrome's stderr.
   */
  static async open(opts: WebSessionOptions): Promise<WebSession> {
    const firstConnectMs = process.env.CI ? 60_000 : 30_000;
    let last: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await WebSession.openOnce(opts, firstConnectMs);
      } catch (e) {
        last = e;
      }
    }
    throw last;
  }

  private static async openOnce(opts: WebSessionOptions, firstConnectMs: number): Promise<WebSession> {
    const dir = opts.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-chrome-'));
    const own = !opts.userDataDir;
    const { child, cdp, stderrTail } = spawnChrome(opts.chromeBin ?? findChrome(), [
      '--headless=new',
      `--user-data-dir=${dir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--font-render-hinting=none',
      '--disable-lcd-text',
      '--disable-partial-raster',
      '--disable-background-networking',
      '--disable-component-update',
      '--mute-audio',
      // CI containers and root shells have no user namespaces for Chrome's sandbox.
      ...(process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      'about:blank',
    ]);
    const kill = async () => {
      const exited = new Promise<void>((r) =>
        child.exitCode !== null ? r() : child.once('exit', () => r()),
      );
      if (!cdp.closed) await cdp.send('Browser.close', {}, undefined, 5_000).catch(() => undefined);
      const timer = setTimeout(() => child.kill('SIGKILL'), 5_000);
      await exited;
      clearTimeout(timer);
      // Helper processes can outlive the main one for a moment; a leftover temp dir is harmless.
      if (own) {
        try {
          fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
        } catch {}
      }
    };
    try {
      const { targetInfos } = await cdp.send<{ targetInfos: Array<{ type: string; targetId: string }> }>(
        'Target.getTargets',
        {},
        undefined,
        firstConnectMs,
      );
      const page = targetInfos.find((t) => t.type === 'page');
      if (!page) throw new Error('Chrome opened without a page target');
      const { sessionId } = await cdp.send<{ sessionId: string }>('Target.attachToTarget', {
        targetId: page.targetId,
        flatten: true,
      });
      const s = new WebSession(cdp, kill, sessionId, opts);
      await s.setup();
      return s;
    } catch (e) {
      await kill();
      const err = stderrTail();
      if (e instanceof Error && err) e.message = `${e.message}\nChrome stderr (tail):\n${err}`;
      throw e;
    }
  }

  private send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}) {
    return this.cdp.send<T>(method, params, this.sessionId);
  }

  private async setup(): Promise<void> {
    const { profile, determinism } = this.opts;
    this.listen();
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Emulation.setDeviceMetricsOverride', {
      width: profile.width,
      height: profile.height,
      deviceScaleFactor: profile.scale,
      mobile: profile.mobile ?? true,
    });
    if (profile.mobile ?? true)
      await this.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (profile.userAgent)
      await this.send('Emulation.setUserAgentOverride', { userAgent: profile.userAgent });
    if (determinism !== false) {
      const d = determinism ?? DEFAULT_DETERMINISM;
      await this.send('Emulation.setTimezoneOverride', { timezoneId: d.timezone });
      await this.send('Emulation.setLocaleOverride', { locale: d.locale }).catch(() => undefined);
      await this.send('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-reduced-motion', value: 'reduce' },
          // Otherwise the page follows the machine: dark on a desk in dark mode, light on a CI runner.
          { name: 'prefers-color-scheme', value: d.colorScheme ?? 'light' },
        ],
      });
      await this.send('Page.addScriptToEvaluateOnNewDocument', { source: determinismScript(d) });
      const css = `${FREEZE_CSS}${d.css ?? ''}`;
      await this.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s)})`,
      });
    }
  }

  private listen(): void {
    // A dialog stops the page until it is answered: every evaluation would wait, and the capture would hang. Accept each one (OK
    // for `confirm`, the default text for `prompt`), as a person who clicks OK, and record it.
    this.cdp.on('Page.javascriptDialogOpening', (p, sid) => {
      if (sid !== undefined && sid !== this.sessionId) return;
      const d = p as { type: string; message: string; defaultPrompt?: string };
      this.dialogs.push({ type: d.type, message: d.message });
      this.send('Page.handleJavaScriptDialog', { accept: true, promptText: d.defaultPrompt ?? '' }).catch(
        () => undefined,
      );
    });
    const text = (a: { value?: unknown; description?: string; type?: string }) =>
      a.value !== undefined ? String(a.value) : (a.description ?? a.type ?? '');
    this.cdp.on('Runtime.exceptionThrown', (p) => {
      const d = (p as { exceptionDetails: { text: string; exception?: { description?: string } } })
        .exceptionDetails;
      this.messages.push({ kind: 'exception', text: d.exception?.description ?? d.text });
    });
    this.cdp.on('Runtime.consoleAPICalled', (p) => {
      const c = p as { type: string; args: Parameters<typeof text>[0][] };
      if (c.type === 'error' || c.type === 'assert')
        this.messages.push({ kind: 'console-error', text: c.args.map(text).join(' ') });
    });
  }

  /** What the pages of this session reported so far. The address and port of the server are cut, so two runs read the same. */
  async pageLog(base: string): Promise<{ address: string; messages: PageMessage[]; dialogs: PageDialog[] }> {
    const cut = (t: string) => t.split(base).join('');
    return {
      address: cut(await this.eval<string>('location.href')),
      messages: this.messages.map((m) => ({ ...m, text: cut(m.text) })),
      dialogs: this.dialogs.map((d) => ({ ...d, message: cut(d.message) })),
    };
  }

  /**
   * Loads the current address again with JavaScript switched off (same cookies, same storage) and captures what is there: the HTML the
   * server sent, laid out by the browser. Ends the session's useful life: scripts stay off.
   */
  async captureWithoutJs(base: string): Promise<ElementTree> {
    const url = await this.eval<string>('location.href');
    await this.send('Emulation.setScriptExecutionDisabled', { value: true });
    const loaded = this.cdp.waitFor('Page.loadEventFired', 30_000);
    await this.send('Page.navigate', { url });
    await loaded;
    // No script runs, so nothing can signal "settled": the load event covers styles and images, then a short pause for fonts.
    await new Promise((r) => setTimeout(r, 300));
    await this.screenshot(`${base}.png`);
    const tree = await this.tree();
    fs.writeFileSync(`${base}.tree.json`, `${JSON.stringify(tree, null, 2)}\n`);
    return tree;
  }

  async goto(url: string): Promise<void> {
    // A hash-only change (`/#/login` after `/#/`) never fires a load event: set the hash and let the router react.
    const current = await this.eval<string>('location.href');
    const [curBase] = current.split('#');
    const [nextBase, nextHash] = url.split('#');
    if (current !== 'about:blank' && curBase === nextBase && nextHash !== undefined) {
      await this.eval(`location.hash = ${JSON.stringify(`#${nextHash}`)}`);
      await this.settle();
      return;
    }
    const loaded = this.cdp.waitFor('Page.loadEventFired', 30_000);
    await this.send('Page.navigate', { url });
    await loaded;
    // A page can send the visitor on while it loads (`location.href = ...` when nobody is signed in): settle through that load.
    await this.settleAfterAction(await this.watchNavigation());
    // Frameworks draw a few random numbers while mounting (React: instance keys). Restart the
    // sequence so the first draw made by the app's own code is draw #1, as in the native build.
    if (this.opts.determinism !== false) await this.eval('window.__rwaReseed && window.__rwaReseed()');
  }

  async eval<T = unknown>(expression: string): Promise<T> {
    const r = await this.send<{
      result: { value?: T };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails)
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value as T;
  }

  /** Fonts ready, the page's own timeouts of up to `TIMER_WAIT_MS`, two animation frames, and a short quiet period. */
  async settle(): Promise<void> {
    await this.eval(`(async () => {
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 120));
      // The page's own timeouts of up to TIMER_WAIT_MS (the shim tracks them), also those set a little after the action (after an
      // await or a few frames): wait while one is due, and settle only after ${TIMER_WATCH_MS} ms with none. Bounded, so a page that
      // keeps setting them still settles (real time: the page's Date is frozen).
      if (window.__rwaTimersDue) {
        const end = window.__rwaNow() + ${TIMER_WAIT_MS + TIMER_WATCH_MS};
        let quietSince = window.__rwaNow();
        while (window.__rwaNow() < end && window.__rwaNow() - quietSince < ${TIMER_WATCH_MS}) {
          const left = window.__rwaTimersDue();
          if (left) {
            await window.__rwaSleep(Math.min(left + 30, Math.max(0, end - window.__rwaNow())));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            quietSince = window.__rwaNow();
          } else await window.__rwaSleep(40);
        }
      }
    })()`);
  }

  /**
   * Taps the first visible control whose accessible name equals `label` (aria-label, else its text
   * without aria-hidden parts, like the element tree), or whose full text equals it.
   */
  async tapText(label: string, nth = 0): Promise<void> {
    const nav = await this.watchNavigation();
    const ok = await this.evalOrNavigated<boolean>(
      nav,
      `(() => {
      const want = ${JSON.stringify(label)};
      const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
      const accName = (root) => {
        const parts = [];
        const rec = (e) => {
          if (e.nodeType === 3) { parts.push(e.textContent); return; }
          if (e.nodeType !== 1 || e.getAttribute('aria-hidden') === 'true') return;
          const c = getComputedStyle(e);
          if (c.display === 'none' || c.visibility === 'hidden') return;
          const block = e !== root && /^(block|flex|grid|list-item|table|flow-root)/.test(c.display);
          if (block) parts.push(' ');
          for (const k of e.childNodes) rec(k);
          if (block) parts.push(' ');
        };
        rec(root);
        return norm(parts.join(''));
      };
      // the elements an earlier flow could tap come first, so the meaning of "nth" stays
      const first = Array.from(document.querySelectorAll('button,a,[role=button],input,[onclick]'));
      const more = Array.from(document.querySelectorAll('[role=tab],[role=checkbox],[role=switch],[role=radio],[role=option],[role=menuitem],summary'));
      const all = first.concat(more.filter((e) => !first.includes(e))).filter((e) => {
        const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
      }).filter((e) => norm(e.getAttribute('aria-label')) === want || accName(e) === want || norm(e.innerText || e.value) === want || (e.labels && Array.from(e.labels).some((l) => norm(l.innerText) === want)));
      const el = all[${nth}];
      if (!el) return false;
      el.click();
      return true;
    })()`,
    );
    if (!ok) throw new Error(`nothing to tap with text "${label}"`);
    await this.settleAfterAction(nav);
  }

  async clickSelector(selector: string): Promise<void> {
    const nav = await this.watchNavigation();
    const ok = await this.evalOrNavigated<boolean>(
      nav,
      `(() => {
      const el = Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find((e) => {
        const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
      });
      if (!el) return false;
      el.click();
      return true;
    })()`,
    );
    if (!ok) throw new Error(`nothing to click at "${selector}"`);
    await this.settleAfterAction(nav);
  }

  /**
   * Starts watching for a page load that an action may cause: a form submit or a plain link (a server-rendered
   * application) replaces the document, and an evaluation running at that moment fails with "Inspected target
   * navigated or closed". Call before the action, then `settleAfterAction`.
   */
  private async watchNavigation(): Promise<NavigationWatch> {
    // The load event is the top frame's only: an iframe that starts loading must not count, or the wait never ends.
    const { frameTree } = await this.send<{ frameTree: { frame: { id: string } } }>('Page.getFrameTree');
    const mainFrame = frameTree.frame.id;
    const w: NavigationWatch = { started: false, loaded: false, offs: [] };
    w.offs.push(
      this.cdp.on('Page.frameStartedLoading', (p, sid) => {
        const mine = sid === undefined || sid === this.sessionId;
        if (mine && (p as { frameId: string }).frameId === mainFrame) w.started = true;
      }),
      // Stopped, not the load event: a same-document navigation (a hash route, pushState) also starts and stops loading
      // but never fires a load event. For a new document, the frame stops loading after its load event.
      this.cdp.on('Page.frameStoppedLoading', (p, sid) => {
        const mine = sid === undefined || sid === this.sessionId;
        if (mine && (p as { frameId: string }).frameId === mainFrame) w.loaded = true;
      }),
    );
    return w;
  }

  /** Runs an expression; when the page navigates away during it, the navigation is recorded instead of failing. */
  private async evalOrNavigated<T>(w: NavigationWatch, expression: string): Promise<T | true> {
    try {
      return await this.eval<T>(expression);
    } catch (e) {
      if (!NAVIGATED.test(String((e as Error).message))) throw e;
      w.started = true;
      return true;
    }
  }

  /** After an action: when it started a page load, wait for the new page's load event, then settle as usual. */
  private async settleAfterAction(w: NavigationWatch): Promise<void> {
    try {
      // a submit starts its request in the next task; give it a moment to show up
      await new Promise((r) => setTimeout(r, 150));
      for (let tries = 0; tries < 3; tries++) {
        if (w.started) {
          const end = Date.now() + 30_000;
          while (!w.loaded && Date.now() < end) await new Promise((r) => setTimeout(r, 25));
          if (!w.loaded)
            throw new Error('the page started loading after the action and did not finish within 30 s');
        }
        try {
          await this.settle();
          // a new page: restart its random sequence, as after `goto`
          if (w.started && this.opts.determinism !== false)
            await this.eval('window.__rwaReseed && window.__rwaReseed()');
          return;
        } catch (e) {
          // a redirect chain or a late navigation: wait for the next load and settle again
          if (!NAVIGATED.test(String((e as Error).message))) throw e;
          w.started = true;
          w.loaded = false;
        }
      }
      await this.settle();
    } finally {
      for (const off of w.offs) off();
    }
  }

  async type(selector: string, text: string): Promise<void> {
    await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('no element for the selector ' + ${JSON.stringify(selector)});
      el.focus();
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await this.settle();
  }

  /** Scrolls the page, or the largest scrolling element when the page itself does not scroll, to `y` from its top. */
  async scrollTo(y: number): Promise<void> {
    const at = await this.eval<number | null>(`(() => {
      const page = document.scrollingElement || document.documentElement;
      let el = page.scrollHeight > page.clientHeight + 1 ? page : null;
      if (!el) {
        const area = (e) => e.clientWidth * e.clientHeight;
        el = Array.from(document.querySelectorAll('*'))
          .filter((e) => e.scrollHeight > e.clientHeight + 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(e).overflowY))
          .sort((a, b) => area(b) - area(a))[0];
      }
      if (!el) return null;
      el.scrollTo({ top: ${Number(y)}, behavior: 'instant' });
      return el.scrollTop;
    })()`);
    if (at === null) throw new Error('nothing on this page scrolls');
    if (Math.abs(at - y) > 1) throw new Error(`cannot scroll to ${y}: the page stops at ${at}`);
    await this.settle();
  }

  async blur(): Promise<void> {
    await this.eval('document.activeElement && document.activeElement.blur()');
    await this.settle();
  }

  private async focus(selector: string): Promise<void> {
    const ok = await this.eval<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.focus();
      return true;
    })()`);
    if (!ok) throw new Error(`nothing to focus at "${selector}"`);
  }

  private async key(name: string): Promise<void> {
    const named: Record<string, { key: string; code: string; keyCode: number; text?: string }> = {
      Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
      Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
      Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
      Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
      ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
      ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
      Space: { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
    };
    let k = named[name];
    if (!k) {
      if ([...name].length !== 1)
        throw new Error(`unknown key "${name}" (one character or ${Object.keys(named).join(', ')})`);
      const upper = name.toUpperCase();
      const letter = /^[A-Z]$/.test(upper);
      k = {
        key: name,
        code: letter ? `Key${upper}` : /^\d$/.test(name) ? `Digit${name}` : '',
        keyCode: letter ? upper.charCodeAt(0) : /^\d$/.test(name) ? name.charCodeAt(0) : 0,
        text: name,
      };
    }
    const base = {
      key: k.key,
      code: k.code,
      windowsVirtualKeyCode: k.keyCode,
      nativeVirtualKeyCode: k.keyCode,
    };
    await this.send('Input.dispatchKeyEvent', {
      type: k.text ? 'keyDown' : 'rawKeyDown',
      ...base,
      text: k.text,
      unmodifiedText: k.text,
    });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  /** Real keystrokes, one key down and up per character, into the element at `selector` (focused first). */
  async keys(selector: string, text: string): Promise<void> {
    await this.focus(selector);
    for (const ch of text) await this.key(ch === '\n' ? 'Enter' : ch === ' ' ? 'Space' : ch);
    await this.settle();
  }

  /** One key press on the focused element, or on `selector` after focusing it. */
  async press(name: string, selector?: string): Promise<void> {
    if (selector) await this.focus(selector);
    const nav = await this.watchNavigation();
    await this.key(name);
    await this.settleAfterAction(nav);
  }

  /** Chooses an option of a `<select>` by value, then fires `input` and `change` as a person's choice does. */
  async select(selector: string, value: string): Promise<void> {
    const ok = await this.eval<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el || el.tagName !== 'SELECT' || !Array.from(el.options).some((o) => o.value === ${JSON.stringify(value)})) return false;
      el.focus();
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(`no <select> at "${selector}" with an option "${value}"`);
    await this.settle();
  }

  async screenshot(file: string): Promise<void> {
    const { data } = await this.send<{ data: string }>('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }

  /** The element tree in the neutral shape. A browser viewport has no status bar, so the chrome offsets are 0. */
  async tree(): Promise<ElementTree> {
    const raw = await this.eval<{
      viewport: { w: number; h: number; scale: number };
      doc: { w: number; h: number };
      scroll: { x: number; y: number };
      items: TreeItem[];
    }>(EXTRACT_TREE_SCRIPT);
    // The web fonts that actually loaded: a page whose font did not arrive is drawn in a fallback, which the trees cannot show otherwise.
    const fonts = await this.eval<string[]>(
      "[...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/[\"']/g, '')} ${f.weight} ${f.style}`).sort()",
    );
    return {
      schema: TREE_SCHEMA,
      source: 'web',
      viewport: raw.viewport,
      contentTop: 0,
      contentBottom: raw.viewport.h,
      items: raw.items,
      capabilities: { textBox: 'lines', state: true, look: true },
      meta: {
        doc: raw.doc,
        ...(raw.scroll.y ? { scroll: raw.scroll } : {}),
        fonts: [...new Set(fonts)],
        profile: this.opts.profile,
      },
    };
  }

  /** Screenshot + tree of the current page state, written as `<base>.png` and `<base>.tree.json`. */
  async capture(base: string): Promise<ElementTree> {
    await this.settle();
    await this.screenshot(`${base}.png`);
    const tree = await this.tree();
    fs.writeFileSync(`${base}.tree.json`, `${JSON.stringify(tree, null, 2)}\n`);
    return tree;
  }

  async close(): Promise<void> {
    await this.kill();
  }
}

/**
 * Static file server for a built web app. Returns the base URL. A path is looked up the way a static host does it: the file
 * itself, then `<path>.html` and `<path>/index.html` (a multi-page export, e.g. Next.js `output: 'export'`), then the
 * export's own `404.html` (served with status 404) when the build has one, then the SPA fallback: the root index.html.
 * A path that is not valid percent-encoding is answered 400.
 */
export function serveStatic(dir: string): Promise<{ url: string; close: () => Promise<void> }> {
  const root = path.resolve(dir);
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
  };
  const server = http.createServer((req, res) => {
    let pathname: string;
    try {
      pathname = decodeURIComponent((req.url ?? '/').split('?')[0]);
    } catch {
      // not valid percent-encoding (a literal `%PUBLIC_URL%` left in a page): a bad request, as a static host answers it
      res.writeHead(400).end();
      return;
    }
    let file = path.join(root, pathname);
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    const isFile = (f: string) =>
      f.startsWith(root + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile();
    let status = 200;
    if (!isFile(file)) {
      const bare = file.replace(/[\\/]+$/, '');
      const rootPage = pathname === '/' || bare === root;
      const found = rootPage ? undefined : [`${bare}.html`, path.join(bare, 'index.html')].find(isFile);
      const notFound = path.join(root, '404.html');
      if (found) file = found;
      else if (!rootPage && isFile(notFound)) {
        file = notFound;
        status = 404;
      } else file = path.join(root, 'index.html');
    }
    res.writeHead(status, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}
