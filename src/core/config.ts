import fs from 'node:fs';
import path from 'node:path';
import { defaultWorkDir, envVar, legacyConfigIn } from './legacy-names.js';
import { DEFAULT_THRESHOLDS, type Thresholds } from './scoring.js';
import type { Rect } from './types.js';
import type { WaiverEntry } from './waivers/types.js';

/** Appearance matrix settings (docs/appearance-matrix.md); expanded into variants by src/modes/app/matrix/variants.ts. */
export interface MatrixConfig {
  appearance?: ('light' | 'dark')[];
  fontScale?: number[];
  locale?: string[];
  /**
   * `one-axis` (default): the base variant plus each other value of each axis once (cheap: 1 + sum of the extras).
   * `cross`: every combination (can be many; capped by `maxVariants`).
   */
  strategy?: 'one-axis' | 'cross';
  /** An explicit list; overrides the axes and the strategy. */
  variants?: { appearance?: 'light' | 'dark'; fontScale?: number; locale?: string }[];
  /** Refuse to expand more variants than this (default 12): each is a full proof pass on a device. */
  maxVariants?: number;
}

export interface ScreenConfig {
  /** Short id used for folders and the board (e.g. `today`, `habit`). */
  name: string;
  /** Route of the original app, opened as `<scheme>://<route>` (e.g. `/habit/h1`). */
  route: string;
  /** Route passed to the native app (defaults to `route`). */
  nativeRoute?: string;
  /** Regions to ignore on this screen, in pt. */
  masks?: Rect[];
  /** Element labels to skip in the frame check (exact or `/regex/`). */
  ignoreLabels?: string[];
  /**
   * iOS: labels (exact or `/regex/`, also matched per line of a merged label) that must be on screen before a capture of
   * either app counts. A miss opens the screen once more; a second miss fails the capture instead of judging another screen.
   */
  expect?: string[];
  /** Free text shown on the board (fixture used, what is covered). */
  note?: string;
}

export interface OriginalApp {
  bundleId: string;
  /** Built simulator `.app` (Release). Relative to the config file. */
  app?: string;
  /** URL scheme used for deep links (from app.json `scheme`). */
  scheme: string;
  /** RN project root (for `rwa capture --build`). */
  project?: string;
  workspace?: string;
  xcodeScheme?: string;
  derivedData?: string;
  /** Android: shell command (run from the config folder) that builds the Release APK `app`. */
  build?: string;
}

export interface NativeApp {
  bundleId: string;
  /** Built simulator `.app`. Relative to the config file. */
  app: string;
  /** Shell command that builds `app` (run from the config folder). */
  build?: string;
  /**
   * How the native app is sent to a screen: `launch-arg` launches it with
   * `-RwaRoute <route>` (no system prompt), `deeplink` opens `<scheme>://<route>`.
   */
  routeMode?: 'launch-arg' | 'deeplink';
  scheme?: string;
}

export interface RwaConfig {
  /** Board title, e.g. "Streakly: React Native to SwiftUI". */
  title: string;
  /** `ios` (default, simulator) or `android` (a device over adb). */
  platform: 'ios' | 'android';
  /** iOS: simulator name or UDID. Android: adb serial or model (empty = the only online device). */
  device: string;
  appearance: 'light' | 'dark';
  original: OriginalApp;
  native: NativeApp;
  /** Shell command that writes the same fixture data into both apps (see docs). */
  seed?: string;
  screens: ScreenConfig[];
  thresholds: Thresholds;
  /** Pixels per point of the device (3 for iPhone 16). Android: 0 = read from `wm density` (dp). */
  scale: number;
  /** Android: 0 = read the status bar height from the screen. Units are dp there. */
  statusBarPt: number;
  /** Android: bottom navigation bar; 0 = read from the screen. */
  homeIndicatorPt: number;
  /** Surface colours excluded from the ink score; `auto` = colours covering >= 10 % of the screen. */
  flats: string[] | 'auto';
  /** Output folder for references, runs and the report. */
  outDir: string;
  /** Folder the config was loaded from; relative paths resolve against it. */
  root: string;
  /** Seconds to wait for a stable frame. */
  settleTimeout: number;
  /** Milliseconds to wait after a launch before the first capture (Android; slow devices render lists late). Default 800. */
  launchWaitMs?: number;
  /**
   * The text-box rule of the frame check (built-in waiver `text-box-rule`): a text element whose origin (or centre or
   * trailing edge) and height match passes even when its width differs, because React Native reports a stretched text
   * box and SwiftUI, Compose or Flutter the glyph box. Default true. Set false when both sides report the same kind of
   * box (React Native on both sides): then every width difference counts. It can only make a proof stricter.
   */
  textBoxRule?: boolean;
  /** Appearance matrix (`rwa matrix`): appearance x text size x language, one proof pass per variant. */
  matrix?: MatrixConfig;
  /** Ledger of every waiver, mask, offset and tolerance this project relies on (`rwa waivers audit`). */
  waivers?: WaiverEntry[];
  /**
   * Web-to-web pairs (`rwa web compare --pixel --config`): an explicit pixel budget replaces the one derived from the
   * noise floor. A budget looser than the floor needs a `web-pixel-budget` entry in `waivers`.
   */
  web?: { pixelBudget?: { maxDiffPx: number } };
  /** Noise floor settings (original captured N times, compared with itself). */
  noiseFloor?: Partial<{ captures: number; unstableInk: number; inkMargin: number; clusterFactor: number }>;
}

/** The config file name, written by `inventory --init` and found by searching upwards. */
export const CONFIG_FILE = 'rewrite-anything.config.json';

/** Replaces `${VAR}` with environment variables (empty if unset). */
export function expandEnv(value: string, env: NodeJS.ProcessEnv = process.env): string {
  return value.replace(/\$\{([A-Z0-9_]+)\}/gi, (_, k: string) => env[k] ?? '');
}

function expandAll<T>(v: T): T {
  if (typeof v === 'string') return expandEnv(v) as T;
  if (Array.isArray(v)) return v.map(expandAll) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, expandAll(x)])) as T;
  }
  return v;
}

export function findConfig(start = process.cwd()): string | null {
  let dir = path.resolve(start);
  for (;;) {
    const f = path.join(dir, CONFIG_FILE);
    if (fs.existsSync(f)) return f;
    const legacy = legacyConfigIn(dir);
    if (legacy) return legacy;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function parseConfig(raw: unknown, root: string): RwaConfig {
  const c = expandAll(raw) as Partial<RwaConfig> & Record<string, unknown>;
  const errors: string[] = [];
  if (!c.original?.bundleId) errors.push('original.bundleId is required');
  if (!c.original?.scheme) errors.push('original.scheme is required (the deep-link scheme)');
  if (!c.native?.bundleId) errors.push('native.bundleId is required');
  if (!c.native?.app) errors.push('native.app is required (path to the built .app)');
  if (!Array.isArray(c.screens) || c.screens.length === 0)
    errors.push('screens must list at least one screen');
  const names = new Set<string>();
  for (const s of c.screens ?? []) {
    if (!s.name || !/^[a-z0-9][a-z0-9-_]*$/i.test(s.name))
      errors.push(`screen name "${s.name}" must be a simple id`);
    if (names.has(s.name)) errors.push(`duplicate screen "${s.name}"`);
    names.add(s.name);
    if (typeof s.route !== 'string') errors.push(`screen "${s.name}" needs a route`);
  }
  if (errors.length) throw new Error(`invalid ${CONFIG_FILE}:\n  - ${errors.join('\n  - ')}`);
  const platform = c.platform === 'android' ? 'android' : 'ios';
  return {
    title: (c.title as string | undefined) || path.basename(root),
    platform,
    device: c.device || (platform === 'android' ? '' : 'iPhone 16'),
    appearance: c.appearance ?? 'light',
    original: c.original!,
    native: { routeMode: 'launch-arg', ...c.native! },
    seed: c.seed,
    screens: c.screens!,
    thresholds: { ...DEFAULT_THRESHOLDS, ...(c.thresholds ?? {}) },
    scale: c.scale ?? (platform === 'android' ? 0 : 3),
    statusBarPt: c.statusBarPt ?? (platform === 'android' ? 0 : 62),
    homeIndicatorPt: c.homeIndicatorPt ?? (platform === 'android' ? 0 : 34),
    flats: c.flats ?? 'auto',
    outDir: path.resolve(
      root,
      process.env.RWA_OUT_DIR ||
        process.env.REWRITE_ANYTHING_OUT_DIR ||
        envVar('OUT_DIR') ||
        (c.outDir as string | undefined) ||
        defaultWorkDir(root),
    ),
    root,
    settleTimeout: c.settleTimeout ?? 25,
    ...(typeof c.launchWaitMs === 'number' ? { launchWaitMs: c.launchWaitMs } : {}),
    ...(c.textBoxRule === false ? { textBoxRule: false } : {}),
    ...(c.noiseFloor ? { noiseFloor: c.noiseFloor } : {}),
    ...(c.matrix && typeof c.matrix === 'object' ? { matrix: c.matrix as MatrixConfig } : {}),
    ...(Array.isArray(c.waivers) ? { waivers: c.waivers } : {}),
    ...(c.web && typeof c.web === 'object' ? { web: c.web as RwaConfig['web'] } : {}),
  };
}

/**
 * A web-to-web pair has no app to launch, so its config is only `web` and `waivers`. This gives the waiver audit
 * the shape it reads, with every native field at its default.
 */
export function parseWebConfig(raw: Record<string, unknown>, root: string): RwaConfig {
  return {
    title: (raw.title as string | undefined) || path.basename(root),
    platform: 'ios',
    device: '',
    appearance: 'light',
    original: { bundleId: '', scheme: '' },
    native: { bundleId: '', app: '' },
    screens: [],
    thresholds: { ...DEFAULT_THRESHOLDS },
    scale: 1,
    statusBarPt: 0,
    homeIndicatorPt: 0,
    flats: [],
    outDir: root,
    root,
    settleTimeout: 25,
    ...(Array.isArray(raw.waivers) ? { waivers: raw.waivers as WaiverEntry[] } : {}),
    ...(raw.web && typeof raw.web === 'object' ? { web: raw.web as RwaConfig['web'] } : {}),
  };
}

export function loadConfig(file?: string): RwaConfig {
  const f = file ? path.resolve(file) : findConfig();
  if (!f) throw new Error(`no ${CONFIG_FILE} found (run \`rwa inventory --init\` or pass --config)`);
  const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (raw && typeof raw === 'object' && raw.web && !raw.original) return parseWebConfig(raw, path.dirname(f));
  return parseConfig(raw, path.dirname(f));
}

export function resolvePath(cfg: RwaConfig, p: string): string {
  return path.resolve(cfg.root, p);
}

export function screenByName(cfg: RwaConfig, name: string): ScreenConfig {
  const s = cfg.screens.find((x) => x.name === name || x.route === name);
  if (!s) throw new Error(`unknown screen "${name}" (known: ${cfg.screens.map((x) => x.name).join(', ')})`);
  return s;
}
