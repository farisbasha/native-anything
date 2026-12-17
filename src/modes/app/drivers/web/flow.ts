import fs from 'node:fs';
import path from 'node:path';

import type { ElementTree } from '../../structural/types.js';
import {
  DEFAULT_DETERMINISM,
  type Determinism,
  type DeviceProfile,
  PROFILES,
  serveStatic,
  WebSession,
} from './capture.js';

/** One action in a state's script. Every state starts from a fresh page load, so states never depend on each other. */
export type FlowAction =
  | { tap: string; nth?: number }
  /** Clicks the first visible element the CSS selector finds: for a control with no text (an icon button) or a `div` with a handler. */
  | { click: string }
  | { type: { selector: string; text: string } }
  | { goto: string }
  /** Scrolls the page (or its main scrolling element) to this offset from the top, in dp. Fails when it cannot go that far. */
  | { scroll: number }
  /** Takes the focus off the field that was typed into, so that no focus style is captured. */
  | { blur: true }
  | { wait: number }
  /**
   * Real keystrokes into the element (focused first): every character is a key down and up, so `keydown`, `keypress`,
   * `input` and `keyup` handlers run, as they do for a person typing. Use it for code that listens to keys (jQuery
   * `.on('keyup')`, AngularJS `ng-keyup`, validation plugins); `type` sets the value and fires one `input` event only.
   */
  | { keys: { selector: string; text: string } }
  /** One key press (`Enter`, `Tab`, `Escape`, `Backspace`, `ArrowDown`, `ArrowUp`, `Space` or one character), on the focused element or on `selector` after focusing it. */
  | { press: string; selector?: string }
  /** Chooses the option with this value in a `<select>` and fires `input` and `change`. */
  | { select: { selector: string; value: string } };

const ACTION_KEYS = ['tap', 'click', 'type', 'goto', 'wait', 'keys', 'press', 'select', 'scroll', 'blur'];

export const PAGE_SCHEMA = 'rwa.web-page.v0';

export interface FlowState {
  name: string;
  /** Path to open first, overriding the flow's `start` (e.g. `/#/login` for a hash-routed app). */
  start?: string;
  actions?: FlowAction[];
  note?: string;
}

export interface Flow {
  /** Path to open first (default `/`). */
  start?: string;
  /**
   * The frozen clock of both sides, ISO date (default 2026-03-02). The browser's cookie jar keeps real time: a page that sets a
   * cookie expiring one hour after a clock frozen in the past sets a cookie that is already expired, and the sign-in is lost
   * without an error. Set a date in the future for an app that does.
   */
  now?: string;
  /**
   * `running`: the clock starts at `now` on each page load and runs at real speed, so script animations timed by `Date.now()`
   * (jQuery's `fadeIn`, `slideUp`, `animate`) finish. Default `frozen`. A page that shows seconds or a live timer differs between
   * two captures with a running clock: the noise floor shows it.
   */
  clock?: 'frozen' | 'running';
  states: FlowState[];
}

export function loadFlow(file: string): Flow {
  const flow = JSON.parse(fs.readFileSync(file, 'utf8')) as Flow;
  if (!Array.isArray(flow.states) || flow.states.length === 0)
    throw new Error(`${file}: "states" must be a non-empty array`);
  for (const s of flow.states) {
    if (!s.name || /[^\w.-]/.test(s.name))
      throw new Error(`${file}: bad state name "${s.name}" (use letters, digits, - _ .)`);
    // An action the driver does not know would be skipped and the state captured without it: refuse the file instead.
    for (const a of s.actions ?? []) {
      const known = Object.keys(a ?? {}).filter((k) => ACTION_KEYS.includes(k));
      if (known.length !== 1)
        throw new Error(
          `${file}: state "${s.name}": every action needs exactly one of ${ACTION_KEYS.join(', ')}, got ${JSON.stringify(a)}`,
        );
    }
  }
  if (flow.now !== undefined && Number.isNaN(Date.parse(flow.now)))
    throw new Error(`${file}: "now" must be an ISO date, got "${flow.now}"`);
  if (flow.clock !== undefined && flow.clock !== 'frozen' && flow.clock !== 'running')
    throw new Error(`${file}: "clock" must be "frozen" or "running", got ${JSON.stringify(flow.clock)}`);
  return flow;
}

export interface CaptureFlowOptions {
  /** URL (`http://...`) or a built app folder that is served locally. */
  target: string;
  flow: Flow;
  outDir: string;
  device?: string;
  profile?: DeviceProfile;
  determinism?: Determinism | false;
  /** Folder for the private Chrome profiles (one fresh profile per state, removed afterwards). Default: system temp. */
  userDataRoot?: string;
  /**
   * A state that cannot be reached: called with the error, and the other states are still captured. `<state>.failed.json` is written. Without it the
   * first failure ends the capture. Either way the state has no tree, so a comparison fails it.
   */
  onFailed?: (state: string, error: Error) => void;
  /** Write `<state>.page.json`: the address, and the console errors and uncaught exceptions of every page the state loaded. */
  console?: boolean;
  /** After each state, load its address once more with JavaScript off and write that into `<outDir>/no-js/`: what the server sent. */
  noJs?: boolean;
}

export async function captureFlow(o: CaptureFlowOptions): Promise<Record<string, ElementTree>> {
  const profile = o.profile ?? PROFILES[o.device ?? 'galaxy-a22-5g'];
  if (!profile) throw new Error(`unknown device "${o.device}". Known: ${Object.keys(PROFILES).join(', ')}`);
  const served = /^https?:\/\//.test(o.target) ? null : await serveStatic(o.target);
  const base = (served?.url ?? o.target).replace(/\/$/, '');
  const trees: Record<string, ElementTree> = {};
  const determinism =
    o.determinism === undefined && (o.flow.now || o.flow.clock)
      ? {
          ...DEFAULT_DETERMINISM,
          ...(o.flow.now ? { now: new Date(o.flow.now).toISOString() } : {}),
          ...(o.flow.clock ? { clock: o.flow.clock } : {}),
        }
      : o.determinism;
  try {
    for (const state of o.flow.states) {
      // an earlier capture of this state must not stand in for one that fails now
      for (const ext of ['png', 'tree.json', 'failed.json'])
        fs.rmSync(path.join(o.outDir, `${state.name}.${ext}`), { force: true });
      const userDataDir = o.userDataRoot ? fs.mkdtempSync(path.join(o.userDataRoot, 'chrome-')) : undefined;
      const s = await WebSession.open({ profile, determinism, userDataDir });
      try {
        await s.goto(base + (state.start ?? o.flow.start ?? '/'));
        for (const a of state.actions ?? []) {
          if ('tap' in a) await s.tapText(a.tap, a.nth ?? 0);
          else if ('click' in a) await s.clickSelector(a.click);
          else if ('type' in a) await s.type(a.type.selector, a.type.text);
          else if ('goto' in a) await s.goto(base + a.goto);
          else if ('scroll' in a) await s.scrollTo(a.scroll);
          else if ('blur' in a) await s.blur();
          else if ('wait' in a) await new Promise((r) => setTimeout(r, a.wait));
          else if ('keys' in a) await s.keys(a.keys.selector, a.keys.text);
          else if ('press' in a) await s.press(a.press, a.selector);
          else if ('select' in a) await s.select(a.select.selector, a.select.value);
          else throw new Error(`unknown action ${JSON.stringify(a)}`);
        }
        trees[state.name] = await s.capture(path.join(o.outDir, state.name));
        if (o.console)
          fs.writeFileSync(
            path.join(o.outDir, `${state.name}.page.json`),
            `${JSON.stringify({ schema: PAGE_SCHEMA, ...(await s.pageLog(base)) }, null, 2)}\n`,
          );
        if (o.noJs) await s.captureWithoutJs(path.join(o.outDir, 'no-js', state.name));
      } catch (e) {
        const error = e instanceof Error ? e : new Error(String(e));
        if (!o.onFailed) throw error;
        fs.mkdirSync(o.outDir, { recursive: true });
        fs.writeFileSync(
          path.join(o.outDir, `${state.name}.failed.json`),
          `${JSON.stringify({ state: state.name, error: error.message }, null, 2)}\n`,
        );
        o.onFailed(state.name, error);
      } finally {
        await s.close();
        if (userDataDir)
          fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
      }
    }
  } finally {
    await served?.close();
  }
  return trees;
}
