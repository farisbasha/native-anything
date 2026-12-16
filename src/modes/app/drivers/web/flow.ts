import fs from 'node:fs';
import path from 'node:path';

import type { ElementTree } from '../../structural/types.js';
import { type Determinism, type DeviceProfile, PROFILES, serveStatic, WebSession } from './capture.js';

/** One action in a state's script. Every state starts from a fresh page load, so states never depend on each other. */
export type FlowAction =
  | { tap: string; nth?: number }
  | { type: { selector: string; text: string } }
  | { goto: string }
  /** Scrolls the page (or its main scrolling element) to this offset from the top, in dp. Fails when it cannot go that far. */
  | { scroll: number }
  /** Takes the focus off the field that was typed into, so that no focus style is captured. */
  | { blur: true }
  | { wait: number };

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
  states: FlowState[];
}

export function loadFlow(file: string): Flow {
  const flow = JSON.parse(fs.readFileSync(file, 'utf8')) as Flow;
  if (!Array.isArray(flow.states) || flow.states.length === 0)
    throw new Error(`${file}: "states" must be a non-empty array`);
  for (const s of flow.states)
    if (!s.name || /[^\w.-]/.test(s.name))
      throw new Error(`${file}: bad state name "${s.name}" (use letters, digits, - _ .)`);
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
}

export async function captureFlow(o: CaptureFlowOptions): Promise<Record<string, ElementTree>> {
  const profile = o.profile ?? PROFILES[o.device ?? 'galaxy-a22-5g'];
  if (!profile) throw new Error(`unknown device "${o.device}". Known: ${Object.keys(PROFILES).join(', ')}`);
  const served = /^https?:\/\//.test(o.target) ? null : await serveStatic(o.target);
  const base = (served?.url ?? o.target).replace(/\/$/, '');
  const trees: Record<string, ElementTree> = {};
  try {
    for (const state of o.flow.states) {
      // an earlier capture of this state must not stand in for one that fails now
      for (const ext of ['png', 'tree.json', 'failed.json'])
        fs.rmSync(path.join(o.outDir, `${state.name}.${ext}`), { force: true });
      const userDataDir = o.userDataRoot ? fs.mkdtempSync(path.join(o.userDataRoot, 'chrome-')) : undefined;
      const s = await WebSession.open({ profile, determinism: o.determinism, userDataDir });
      try {
        await s.goto(base + (state.start ?? o.flow.start ?? '/'));
        for (const a of state.actions ?? []) {
          if ('tap' in a) await s.tapText(a.tap, a.nth ?? 0);
          else if ('type' in a) await s.type(a.type.selector, a.type.text);
          else if ('goto' in a) await s.goto(base + a.goto);
          else if ('scroll' in a) await s.scrollTo(a.scroll);
          else if ('blur' in a) await s.blur();
          else if ('wait' in a) await new Promise((r) => setTimeout(r, a.wait));
          else throw new Error(`unknown action ${JSON.stringify(a)}`);
        }
        trees[state.name] = await s.capture(path.join(o.outDir, state.name));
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
