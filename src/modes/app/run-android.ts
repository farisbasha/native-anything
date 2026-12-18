import fs from 'node:fs';
import path from 'node:path';

import type { RwaConfig, ScreenConfig } from '../../core/config.js';
import { resolvePath } from '../../core/config.js';
import { withLegacyEnv } from '../../core/legacy-names.js';
import { type Offset, type ReferenceMeta, type RunRecord, refDir, runsDir } from '../../core/records.js';
import { judge } from '../../core/scoring.js';
import { sh } from '../../core/util/exec.js';
import { info, step, warn } from '../../core/util/log.js';
import { readPng, writePng } from '../../core/util/png.js';
import { colourChanges } from './comparators/colour.js';
import { compareFrames, type Element, type FrameResult, formatFrames } from './comparators/frames.js';
import { bestOffset, comparePngs } from './comparators/pixel.js';
import { diffWhere } from './comparators/where.js';
import { Adb, type DeviceState } from './drivers/android/adb.js';
import { captureScreen, notInFrontReason } from './drivers/android/capture.js';
import {
  extractAndroidElements,
  parseUiDump,
  systemInsets,
  systemWindowCover,
} from './drivers/android/uidump.js';
import { buildCompose } from './profiles/compose/build.js';
import { buildFlutter } from './profiles/flutter/build.js';
import { buildOriginalAndroid } from './profiles/rn-expo/build-android.js';
import { printRecord, today } from './run.js';

export interface AndroidSession {
  /** Config with `scale`, `statusBarPt`, `homeIndicatorPt` filled in from the device (dp). */
  cfg: RwaConfig;
  adb: Adb;
  screen: { w: number; h: number };
  seeded: boolean;
  /** The old-target warning was checked for the original in this session (Adb.acknowledgeOldTargetWarning). */
  oldTargetChecked?: boolean;
}

const stateFile = (cfg: RwaConfig) => path.join(cfg.outDir, 'device-state.json');

/**
 * Prepares the device (light/dark, font 1.0, demo status bar) and remembers what it changed in
 * `<outDir>/device-state.json`. An existing file is kept: it holds the state from before the
 * first crashed run, which is the one to restore. `rwa shutdown` restores and removes it.
 */
export async function openAndroidSession(cfg: RwaConfig): Promise<AndroidSession> {
  const adb = await Adb.open(cfg.device);
  fs.mkdirSync(cfg.outDir, { recursive: true });
  const before: DeviceState = await adb.prepare(cfg.appearance);
  if (!fs.existsSync(stateFile(cfg))) fs.writeFileSync(stateFile(cfg), JSON.stringify(before, null, 2));
  if (await adb.isLocked()) {
    warn(
      'the device shows a lock screen; unlock it (a PIN cannot be dismissed over adb) or frames will be blank',
    );
  }
  const screen = await adb.size();
  const scale = cfg.scale || (await adb.density()) / 160;
  let { statusBarPt, homeIndicatorPt } = cfg;
  if (!statusBarPt || !homeIndicatorPt) {
    // system bars: dumpsys window insets first (One UI hides them from uiautomator), then the dump
    let ins = await adb.insets(screen.h).catch(() => null);
    if (!ins) {
      try {
        ins = systemInsets(parseUiDump(await adb.uiDump()), screen.h);
      } catch {
        ins = null;
      }
    }
    const dp = (px: number) => Math.round((px / scale) * 10) / 10;
    statusBarPt = statusBarPt || (ins?.top ? dp(ins.top) : 24);
    homeIndicatorPt = homeIndicatorPt || (ins?.bottom ? dp(ins.bottom) : 0);
  }
  info(
    `device ${adb.serial}: ${screen.w}x${screen.h}, ${scale.toFixed(4)} px/dp, bars ${statusBarPt} dp top / ${homeIndicatorPt} dp bottom`,
  );
  return {
    cfg: { ...cfg, scale, statusBarPt, homeIndicatorPt },
    adb,
    screen,
    seeded: false,
  };
}

/** Puts the device settings back (night mode, font scale, demo mode) and forgets the saved state. */
export async function restoreAndroid(cfg: RwaConfig): Promise<boolean> {
  const f = stateFile(cfg);
  if (!fs.existsSync(f)) return false;
  const state = JSON.parse(fs.readFileSync(f, 'utf8')) as DeviceState;
  const adb = await Adb.open(state.serial);
  await adb.restore(state);
  fs.unlinkSync(f);
  return true;
}

export async function ensureOriginalAndroid(s: AndroidSession, force = false): Promise<void> {
  const { cfg, adb } = s;
  if (force || !(await adb.isInstalled(cfg.original.bundleId))) {
    if (!cfg.original.app) {
      throw new Error(`${cfg.original.bundleId} is not installed; set original.app (the Release APK)`);
    }
    step('installing original app');
    await adb.install(resolvePath(cfg, cfg.original.app));
    s.oldTargetChecked = false;
  }
  if (!s.oldTargetChecked) {
    // An original that targets an old SDK opens under a system warning; acknowledge it once, before the seed writes its data.
    if (await adb.acknowledgeOldTargetWarning(cfg.original.bundleId)) {
      info(
        `${cfg.original.bundleId}: acknowledged Android's "built for an older version" warning (its targetSdk is old)`,
      );
      s.seeded = false;
    }
    s.oldTargetChecked = true;
  }
}

/** Builds the original Release APK (profiles/rn-expo/build-android.ts, or profiles/flutter/build.ts when `original.project` holds a pubspec.yaml) and installs it. */
export async function buildOriginalAndroidApp(s: AndroidSession): Promise<void> {
  const isFlutter =
    !!s.cfg.original.project &&
    fs.existsSync(path.join(resolvePath(s.cfg, s.cfg.original.project), 'pubspec.yaml'));
  const r = isFlutter ? await buildFlutter(s.cfg, 'original') : await buildOriginalAndroid(s.cfg);
  if (!r.ok) throw new Error(`original build failed after ${r.seconds}s:\n${r.log.slice(-3000)}`);
  info(`original built in ${r.seconds}s: ${r.apk}`);
  s.cfg.original.app = r.apk;
  await ensureOriginalAndroid(s, true);
}

export async function buildAndInstallNativeAndroid(s: AndroidSession, build = true): Promise<number> {
  const t = Date.now();
  const { cfg, adb } = s;
  if (build) {
    const b = await buildCompose(cfg);
    if (!b.ok) throw new Error(`native build failed:\n${b.log}`);
  }
  await adb.terminate(cfg.native.bundleId);
  if ((await adb.installPort(resolvePath(cfg, cfg.native.app), cfg.native.bundleId)) === 'reinstalled')
    warn(
      `${cfg.native.bundleId}: the installed port was signed with another key; uninstalled and installed this build`,
    );
  return Date.now() - t;
}

/**
 * Runs the seed command once per session. Env: RWA_SERIAL, RWA_ORIGINAL_PKG,
 * RWA_NATIVE_PKG (and ADB). Both apps must be installed; app data is reachable with
 * `adb shell run-as <pkg>` only if the APK is debuggable (documented in the pack).
 */
export async function seedAndroid(s: AndroidSession): Promise<void> {
  if (!s.cfg.seed || s.seeded) return;
  const { cfg, adb } = s;
  await adb.terminate(cfg.original.bundleId);
  await adb.terminate(cfg.native.bundleId);
  const env = {
    ...process.env,
    ...withLegacyEnv({
      RWA_SERIAL: adb.serial,
      RWA_ORIGINAL_PKG: cfg.original.bundleId,
      RWA_NATIVE_PKG: cfg.native.bundleId,
    }),
  };
  step(`seed: ${cfg.seed}`);
  const r = await sh(cfg.seed ?? '', { cwd: cfg.root, env, timeoutMs: 300_000 });
  if (r.code !== 0) throw new Error(`seed failed (${r.code}): ${(r.stderr || r.stdout).trim().slice(-2000)}`);
  s.seeded = (await adb.isInstalled(cfg.original.bundleId)) && (await adb.isInstalled(cfg.native.bundleId));
}

export async function elementsNow(s: AndroidSession, screen: ScreenConfig): Promise<Element[]> {
  const { cfg } = s;
  const nodes = parseUiDump(await s.adb.uiDump());
  const cover = systemWindowCover(nodes);
  if (cover)
    throw new Error(
      `a system window covers the application, so this capture is not of the screen: "${cover}"`,
    );
  return extractAndroidElements(nodes, cfg.scale, s.screen, {
    topPt: cfg.statusBarPt,
    bottomPt: s.screen.h / cfg.scale - cfg.homeIndicatorPt,
    ignore: screen.ignoreLabels,
  });
}

function readMeta(cfg: RwaConfig, screen: ScreenConfig): ReferenceMeta | null {
  const f = path.join(refDir(cfg, screen), 'meta.json');
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as ReferenceMeta) : null;
}

/** Captures (or reuses) the original screen: screenshot + element frames (uiautomator), cached per day. */
export async function referenceAndroid(
  s: AndroidSession,
  screen: ScreenConfig,
  opts: { refresh?: boolean; hierarchy?: boolean } = {},
): Promise<{ png: string; elements: Element[] | null; meta: ReferenceMeta; ms: number }> {
  const { cfg } = s;
  const dir = refDir(cfg, screen);
  const png = path.join(dir, 'original.png');
  const hierFile = path.join(dir, 'original-elements.json');
  const meta = readMeta(cfg, screen);
  const wantHier = opts.hierarchy !== false;
  const fresh =
    !opts.refresh &&
    meta &&
    meta.day === today() &&
    !meta.notInFront &&
    meta.route === screen.route &&
    fs.existsSync(png) &&
    (!wantHier || meta.hasHierarchy);
  const t = Date.now();
  if (!fresh) {
    await ensureOriginalAndroid(s);
    await seedAndroid(s);
    step(`capturing original ${screen.route}`);
    const shot = await captureScreen(cfg, s.adb, 'original', screen, png);
    if (!shot.stable) warn('original frame was not stable; the reference may contain an animation frame');
    let hasHierarchy = false;
    if (wantHier) {
      fs.writeFileSync(hierFile, JSON.stringify(await elementsNow(s, screen)));
      hasHierarchy = true;
    }
    const m: ReferenceMeta = {
      screen: screen.name,
      route: screen.route,
      capturedAt: new Date().toISOString(),
      day: today(),
      hasHierarchy,
      ...(shot.reopened ? { reopened: true as const } : {}),
      ...(shot.notInFront ? { notInFront: shot.notInFront } : {}),
    };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(m, null, 2));
  }
  const m = readMeta(cfg, screen)!;
  const elements =
    m.hasHierarchy && fs.existsSync(hierFile)
      ? (JSON.parse(fs.readFileSync(hierFile, 'utf8')) as Element[])
      : null;
  return { png, elements, meta: m, ms: Date.now() - t };
}

function nextIteration(cfg: RwaConfig, screen: ScreenConfig): number {
  const dir = runsDir(cfg, screen);
  if (!fs.existsSync(dir)) return 1;
  const nums = fs
    .readdirSync(dir)
    .map((d) => Number.parseInt(d, 10))
    .filter((n) => Number.isFinite(n));
  return nums.length ? Math.max(...nums) + 1 : 1;
}

export interface AndroidParityOptions {
  build?: boolean;
  frames?: 'auto' | 'always' | 'never';
  refresh?: boolean;
}

/** One proof iteration for one screen on a real device. Same record shape and thresholds as iOS. */
export async function parityAndroid(
  s: AndroidSession,
  screen: ScreenConfig,
  opts: AndroidParityOptions = {},
): Promise<RunRecord> {
  const { cfg } = s;
  const timings: Record<string, number> = {};
  timings.build = await buildAndInstallNativeAndroid(s, opts.build !== false);
  let t = Date.now();
  await ensureOriginalAndroid(s);
  await seedAndroid(s);
  const ref = await referenceAndroid(s, screen, {
    refresh: opts.refresh,
    hierarchy: opts.frames !== 'never',
  });
  timings.reference = ref.ms;

  const iteration = nextIteration(cfg, screen);
  const dir = path.join(runsDir(cfg, screen), String(iteration).padStart(4, '0'));
  fs.mkdirSync(dir, { recursive: true });
  t = Date.now();
  const nativeShot = await captureScreen(cfg, s.adb, 'native', screen, path.join(dir, 'native.png'));
  timings.capture = Date.now() - t;

  t = Date.now();
  const a = readPng(ref.png);
  const b = readPng(path.join(dir, 'native.png'));
  const pixelOpts = {
    scale: cfg.scale,
    topMaskPt: cfg.statusBarPt,
    bottomMaskPt: cfg.homeIndicatorPt,
    masks: screen.masks,
    flats: cfg.flats,
  };
  const { result: pixel, diff } = comparePngs(a, b, pixelOpts);
  writePng(path.join(dir, 'diff.png'), diff);
  fs.copyFileSync(ref.png, path.join(dir, 'original.png'));
  const offsets: Offset[] = pixel.clusters.slice(0, 5).map((cl) => {
    const pad = 12;
    const o = bestOffset(a, b, { x: cl.x - pad, y: cl.y - pad, w: cl.w + pad * 2, h: cl.h + pad * 2 });
    return { cluster: cl, ...o };
  });
  timings.pixel = Date.now() - t;

  let frames: FrameResult | null = null;
  let portEls: Element[] | null = null;
  const pixelPass =
    !pixel.flatsMismatch &&
    pixel.inkMatch >= cfg.thresholds.inkMatch &&
    pixel.largestClusterPx <= cfg.thresholds.maxClusterPx &&
    pixel.surfaceClusterPx <= cfg.thresholds.maxClusterPx;
  const wantFrames = opts.frames === 'always' || ((opts.frames ?? 'auto') === 'auto' && pixelPass);
  if (wantFrames && ref.elements) {
    t = Date.now();
    const nativeEls = await elementsNow(s, screen);
    fs.writeFileSync(path.join(dir, 'native-elements.json'), JSON.stringify(nativeEls));
    portEls = nativeEls;
    frames = compareFrames(ref.elements, nativeEls, cfg.thresholds.framePt, { textBoxRule: cfg.textBoxRule });
    fs.writeFileSync(path.join(dir, 'frames.txt'), `${formatFrames(frames)}\n`);
    timings.frames = Date.now() - t;
  }

  // names the elements that hold the counted pixels of a failed pixel check (reason lines only, never the status)
  const where = diffWhere(
    { a, b, diff, pixel, opts: pixelOpts, original: ref.elements, port: portEls },
    cfg.thresholds,
  );
  // labelled elements of the original whose ink is another colour in the port
  const colours = colourChanges(
    a,
    b,
    ref.elements,
    pixelOpts,
    cfg.thresholds.textColourDelta,
    cfg.thresholds.framePt,
  );
  const verdict = judge(pixel, frames, cfg.thresholds, where, colours);
  // a capture that shows another app is a failed run of this screen, never a verdict on the port (#462)
  const away = notInFrontReason(ref.meta.notInFront, nativeShot.notInFront);
  const reopened = [
    ...(ref.meta.reopened ? (['original'] as const) : []),
    ...(nativeShot.reopened ? (['native'] as const) : []),
  ];
  const record: RunRecord = {
    screen: screen.name,
    route: screen.route,
    iteration,
    at: new Date().toISOString(),
    status: away ? 'fail' : verdict.status,
    reasons: away ? [away, ...verdict.reasons] : verdict.reasons,
    pixel,
    frames: frames
      ? {
          rnElements: frames.rnElements,
          nativeElements: frames.nativeElements,
          matched: frames.matched,
          missing: frames.missing,
          withinPt: frames.withinPt,
          textBox: frames.textBox,
          worstDeltaPt: frames.worstDeltaPt,
        }
      : null,
    offsets,
    timings,
    referenceDay: ref.meta.day,
    ...(reopened.length ? { reopened: [...reopened] } : {}),
    note: screen.note,
  };
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(record, null, 2));
  printRecord(record, cfg, frames);
  return record;
}
