import fs from 'node:fs';
import path from 'node:path';

import type { RwaConfig, ScreenConfig } from '../../core/config.js';
import { resolvePath } from '../../core/config.js';
import { envVar, withLegacyEnv } from '../../core/legacy-names.js';
import { type Offset, type ReferenceMeta, type RunRecord, refDir, runsDir } from '../../core/records.js';
import { judge, type Status } from '../../core/scoring.js';
import { sh } from '../../core/util/exec.js';
import { c, info, step, warn } from '../../core/util/log.js';
import { readPng, writePng } from '../../core/util/png.js';
import { colourChanges } from './comparators/colour.js';
import {
  compareFrames,
  type Element,
  extractElements,
  type FrameResult,
  formatFrames,
} from './comparators/frames.js';
import { bestOffset, comparePngs } from './comparators/pixel.js';
import { diffWhere } from './comparators/where.js';
import {
  captureScreen,
  confirmShotAfterHierarchy,
  ensureNotBlank,
  nativeAppPath,
  stableShot,
} from './drivers/ios/capture.js';
import { hierarchy } from './drivers/ios/maestro.js';
import {
  appDataContainer,
  boot,
  type Device,
  install,
  isInstalled,
  preapproveScheme,
  prepareDevice,
  resolveDevice,
  schemeApproved,
  terminate,
} from './drivers/ios/simctl.js';
import { buildOriginal } from './profiles/rn-expo/build.js';
import { buildNative } from './profiles/swiftui/build.js';

export interface Session {
  cfg: RwaConfig;
  device: Device;
  seeded: boolean;
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export async function openSession(cfg: RwaConfig): Promise<Session> {
  const device = await resolveDevice(cfg.device);
  if (device.state !== 'Booted' && !envVar('NO_PREAPPROVE')) {
    // Write the "Open in …?" answer before boot, so deep links never show the prompt.
    const schemes: Array<[string, string]> = [[cfg.original.scheme, cfg.original.bundleId]];
    if (cfg.native.routeMode === 'deeplink' && cfg.native.scheme)
      schemes.push([cfg.native.scheme, cfg.native.bundleId]);
    for (const [scheme, bundleId] of schemes) {
      if (!(await schemeApproved(device, scheme, bundleId))) await preapproveScheme(device, scheme, bundleId);
    }
  }
  await boot(device);
  await prepareDevice(device.udid, cfg.appearance);
  return { cfg, device, seeded: false };
}

/** Installs the original app if a path is configured and it is missing (or `force`). */
export async function ensureOriginal(s: Session, force = false): Promise<void> {
  const { cfg, device } = s;
  if (!force && (await isInstalled(device.udid, cfg.original.bundleId))) return;
  if (!cfg.original.app) {
    throw new Error(
      `${cfg.original.bundleId} is not installed; set original.app or run \`rwa capture --build\``,
    );
  }
  step('installing original app');
  await install(device.udid, resolvePath(cfg, cfg.original.app));
}

export async function buildAndInstallNative(s: Session, build = true): Promise<number> {
  const t = Date.now();
  if (build) {
    const b = await buildNative(s.cfg);
    if (!b.ok) throw new Error(`native build failed:\n${b.log}`);
  }
  await terminate(s.device.udid, s.cfg.native.bundleId);
  await install(s.device.udid, nativeAppPath(s.cfg));
  return Date.now() - t;
}

export async function buildOriginalApp(s: Session): Promise<void> {
  const r = await buildOriginal(s.cfg);
  if (!r.ok) throw new Error(`original build failed after ${r.attempts} attempt(s):\n${r.log.slice(-3000)}`);
  info(`original built in ${r.seconds}s (${r.attempts} attempt(s)): ${r.app}`);
  s.cfg.original.app = r.app;
  await ensureOriginal(s, true);
}

/**
 * Runs the configured seed command once per session, so both apps show the same data.
 * Env: RWA_UDID, RWA_ORIGINAL_DATA / RWA_NATIVE_DATA (app data containers).
 */
export async function seed(s: Session): Promise<void> {
  if (!s.cfg.seed || s.seeded) return;
  const { cfg, device } = s;
  await terminate(device.udid, cfg.original.bundleId);
  await terminate(device.udid, cfg.native.bundleId);
  const vars = {
    RWA_UDID: device.udid,
    RWA_ORIGINAL_DATA: (await appDataContainer(device.udid, cfg.original.bundleId)) ?? '',
    RWA_NATIVE_DATA: (await appDataContainer(device.udid, cfg.native.bundleId)) ?? '',
  };
  const env = { ...process.env, ...withLegacyEnv(vars) };
  step(`seed: ${cfg.seed}`);
  const r = await sh(cfg.seed ?? '', { cwd: cfg.root, env, timeoutMs: 300_000 });
  if (r.code !== 0) throw new Error(`seed failed (${r.code}): ${(r.stderr || r.stdout).trim().slice(-2000)}`);
  // Only done once both apps received the fixture (a missing app has no data container yet).
  s.seeded = !!vars.RWA_ORIGINAL_DATA && !!vars.RWA_NATIVE_DATA;
}

function readMeta(cfg: RwaConfig, screen: ScreenConfig): ReferenceMeta | null {
  const f = path.join(refDir(cfg, screen), 'meta.json');
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as ReferenceMeta) : null;
}

/** Captures (or reuses) the original screen: screenshot + element hierarchy, cached per day. */
export async function reference(
  s: Session,
  screen: ScreenConfig,
  opts: { refresh?: boolean; hierarchy?: boolean } = {},
): Promise<{ png: string; elements: Element[] | null; meta: ReferenceMeta; ms: number }> {
  const { cfg, device } = s;
  const dir = refDir(cfg, screen);
  const png = path.join(dir, 'original.png');
  const hierFile = path.join(dir, 'original-hierarchy.json');
  const meta = readMeta(cfg, screen);
  const wantHier = opts.hierarchy !== false;
  const fresh =
    !opts.refresh &&
    meta &&
    meta.day === today() &&
    meta.route === screen.route &&
    fs.existsSync(png) &&
    (!wantHier || meta.hasHierarchy);
  const t = Date.now();
  if (!fresh) {
    await ensureOriginal(s);
    await seed(s);
    step(`capturing original ${screen.route}`);
    const shot = await captureScreen(cfg, device, 'original', screen, png);
    if (!shot.stable) warn('original frame was not stable; the reference may contain an animation frame');
    let retakes = shot.retakes ?? 0;
    let hasHierarchy = false;
    if (wantHier) {
      step('reading original element hierarchy (maestro, ~30 s)');
      fs.writeFileSync(hierFile, JSON.stringify(await hierarchy(device.udid)));
      hasHierarchy = true;
      // The hierarchy is only read once the target screen is up: confirm the screenshot is not a splash frame.
      await confirmShotAfterHierarchy(device.udid, png);
      // The frame confirmed after the hierarchy may be a different one: it must not be blank either.
      const final = await ensureNotBlank(
        { file: png, captures: 0, stable: true, ms: 0 },
        { screen: screen.name, side: 'original' },
        () => stableShot(device.udid, png, cfg.settleTimeout),
      );
      retakes += final.retakes ?? 0;
    }
    const m: ReferenceMeta = {
      screen: screen.name,
      route: screen.route,
      capturedAt: new Date().toISOString(),
      day: today(),
      hasHierarchy,
      ...(retakes ? { captureRetakes: retakes } : {}),
    };
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(m, null, 2));
  }
  const m = readMeta(cfg, screen)!;
  const elements = m.hasHierarchy && fs.existsSync(hierFile) ? filterElements(cfg, screen, hierFile) : null;
  return { png, elements, meta: m, ms: Date.now() - t };
}

function filterElements(cfg: RwaConfig, screen: ScreenConfig, file: string): Element[] {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const heightPt = (readPng(path.join(path.dirname(file), 'original.png')).height || 2556) / cfg.scale;
  return extractElements(json, {
    topPt: cfg.statusBarPt,
    bottomPt: heightPt - cfg.homeIndicatorPt,
    ignore: screen.ignoreLabels,
  });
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

export interface ParityOptions {
  build?: boolean;
  /** `auto`: read frames only when pixels pass. */
  frames?: 'auto' | 'always' | 'never';
  refresh?: boolean;
}

/** One proof iteration for one screen. Every run is kept under runs/<screen>/<n>/ for the board. */
export async function parity(s: Session, screen: ScreenConfig, opts: ParityOptions = {}): Promise<RunRecord> {
  const { cfg, device } = s;
  const timings: Record<string, number> = {};
  // Install the native app first, so the seed hook reaches both data containers.
  timings.build = await buildAndInstallNative(s, opts.build !== false);
  let t = Date.now();
  const ref = await reference(s, screen, { refresh: opts.refresh, hierarchy: opts.frames !== 'never' });
  timings.reference = ref.ms;
  await seed(s);

  const iteration = nextIteration(cfg, screen);
  const dir = path.join(runsDir(cfg, screen), String(iteration).padStart(4, '0'));
  fs.mkdirSync(dir, { recursive: true });
  t = Date.now();
  const nativeShot = await captureScreen(cfg, device, 'native', screen, path.join(dir, 'native.png'));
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
    step('reading native element hierarchy (maestro, ~30 s)');
    const hierFile = path.join(dir, 'native-hierarchy.json');
    fs.writeFileSync(hierFile, JSON.stringify(await hierarchy(device.udid)));
    const nativeEls = extractElements(JSON.parse(fs.readFileSync(hierFile, 'utf8')), {
      topPt: cfg.statusBarPt,
      bottomPt: a.height / cfg.scale - cfg.homeIndicatorPt,
      ignore: screen.ignoreLabels,
    });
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
  const record: RunRecord = {
    screen: screen.name,
    route: screen.route,
    iteration,
    at: new Date().toISOString(),
    status: verdict.status,
    reasons: verdict.reasons,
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
    ...(ref.meta.captureRetakes || nativeShot.retakes
      ? { captureRetakes: { original: ref.meta.captureRetakes ?? 0, native: nativeShot.retakes ?? 0 } }
      : {}),
    note: screen.note,
  };
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(record, null, 2));
  printRecord(record, cfg, frames);
  return record;
}

const statusColor = (st: Status) =>
  st === 'pass'
    ? c.green(st.toUpperCase())
    : st === 'fail'
      ? c.red(st.toUpperCase())
      : c.yellow(st.toUpperCase());

export function printRecord(r: RunRecord, cfg: RwaConfig, frames: FrameResult | null): void {
  const p = r.pixel;
  info(
    `${statusColor(r.status)} ${c.bold(r.screen)} #${r.iteration}  ink ${p.inkMatch}%  content ${p.contentMatch}%  ` +
      `raw ${p.rawMatch}%  largest cluster ${p.largestClusterPx} px²`,
  );
  for (const reason of r.reasons) info(`  - ${reason}`);
  const s = cfg.scale;
  for (const o of r.offsets) {
    const cl = o.cluster;
    const where = `[${Math.round(cl.x / s)},${Math.round(cl.y / s)} ${Math.round(cl.w / s)}x${Math.round(cl.h / s)}] pt`;
    const shift =
      o.dx === 0 && o.dy === 0
        ? 'no shift helps (content differs: glyph, colour, size or missing element)'
        : `native is off by dx=${(o.dx / s).toFixed(2)} dy=${(o.dy / s).toFixed(2)} pt (aligning fixes ${Math.round(o.improvement * 100)}%)`;
    info(c.dim(`  cluster ${cl.pixels} px² at ${where}: ${shift}`));
  }
  if (frames) info(c.dim(formatFrames(frames)));
  info(c.dim(`  timings ms ${JSON.stringify(r.timings)}`));
}

export type { Offset, ReferenceMeta, RunRecord } from '../../core/records.js';
export { buildOriginal };
