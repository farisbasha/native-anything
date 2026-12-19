import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { PNG } from 'pngjs';

import type { RwaConfig, ScreenConfig } from '../../../../core/config.js';
import { resolvePath } from '../../../../core/config.js';
import { routeKeys } from '../../../../core/legacy-names.js';
import { sleep } from '../../../../core/util/exec.js';
import { step, warn } from '../../../../core/util/log.js';
import { dominantShare, isBlankFrame, lumaStdDev } from '../../../../core/util/png.js';
import { ensureExpectedScreen } from './expect-screen.js';
import { approvalFlow, hierarchy, runFlow } from './maestro.js';
import { type Device, isRunning, launch, openUrl, schemeApproved, screenshot, terminate } from './simctl.js';

export interface StableShot {
  file: string;
  captures: number;
  stable: boolean;
  ms: number;
  /** Blank frames that were thrown away and taken again (0 for a first-time good capture). */
  retakes?: number;
}

/** Retakes allowed for a blank (one-colour) capture. Nothing else triggers a retake: a frame that differs is a result. */
export const BLANK_RETAKES = 3;

/**
 * A one-colour frame is never a valid screen. Retakes it up to `retakes` times (each retake waits for the app to settle
 * again), then fails with "capture failed: <screen>, <side>", which is a different message from any port failure.
 * The same rule runs for the original and the port, so a port that really renders blank fails too.
 */
export async function ensureNotBlank(
  shot: StableShot,
  label: { screen: string; side: string },
  retake: () => Promise<StableShot>,
  retakes = BLANK_RETAKES,
): Promise<StableShot> {
  let cur = shot;
  let used = 0;
  while (isBlankFrame(PNG.sync.read(fs.readFileSync(cur.file)))) {
    if (used >= retakes) throw new Error(`capture failed: ${label.screen}, ${label.side}`);
    used++;
    warn(`${label.side} ${label.screen}: blank capture, retake ${used}/${retakes}`);
    cur = await retake();
  }
  return { ...cur, retakes: used };
}

/**
 * Screenshots until `needed` consecutive captures are identical and not blank. A cold launch is
 * black and a splash screen is one colour with a logo: both are stable, so frames where one
 * colour covers more than 98.5 % of the screen (or that are near-uniform) never count.
 */
export async function stableShot(
  udid: string,
  out: string,
  timeoutS = 25,
  gapMs = 600,
  needed = 3,
): Promise<StableShot> {
  const start = Date.now();
  const tmp = `${out}.tmp.png`;
  let prev = '';
  let same = 0;
  let n = 0;
  await sleep(800);
  while (Date.now() - start < timeoutS * 1000) {
    await screenshot(udid, tmp);
    n++;
    const img = PNG.sync.read(fs.readFileSync(tmp));
    const blank = lumaStdDev(img) < 0.01 || dominantShare(img) > 0.985;
    const hash = crypto.createHash('sha1').update(img.data).digest('hex');
    same = !blank && hash === prev ? same + 1 : 0;
    if (same >= needed - 1) {
      fs.renameSync(tmp, out);
      return { file: out, captures: n, stable: true, ms: Date.now() - start };
    }
    prev = blank ? '' : hash;
    await sleep(gapMs);
  }
  if (fs.existsSync(tmp)) fs.renameSync(tmp, out);
  return { file: out, captures: n, stable: false, ms: Date.now() - start };
}

/** True when two PNG files hold the same pixels (the encoder may differ). */
export function pngPixelsEqual(a: string, b: string): boolean {
  const x = PNG.sync.read(fs.readFileSync(a));
  const y = PNG.sync.read(fs.readFileSync(b));
  return x.width === y.width && x.height === y.height && Buffer.compare(x.data, y.data) === 0;
}

export interface ConfirmedShot {
  /** The frame changed between the first capture and the one taken after the hierarchy (splash, transition). */
  replaced: boolean;
  attempts: number;
}

/**
 * The first screenshot is taken as soon as the frame is stable, which a launch or splash screen also is.
 * Call this AFTER the hierarchy was read (the target screen is up by then): it retakes the screenshot and
 * compares it with `out`. A different frame replaces `out` and is confirmed again, with a growing pause, until
 * two consecutive stable shots agree. Throws if it never settles.
 */
export async function confirmShotAfterHierarchy(
  udid: string,
  out: string,
  opts: {
    attempts?: number;
    backoffMs?: number;
    timeoutS?: number;
    shoot?: (udid: string, file: string, timeoutS: number) => Promise<StableShot>;
  } = {},
): Promise<ConfirmedShot> {
  const attempts = opts.attempts ?? 4;
  const shoot = opts.shoot ?? ((u, f, t) => stableShot(u, f, t));
  const tmp = `${out}.confirm.png`;
  let replaced = false;
  try {
    for (let i = 1; i <= attempts; i++) {
      const shot = await shoot(udid, tmp, opts.timeoutS ?? 25);
      if (shot.stable && pngPixelsEqual(out, tmp)) return { replaced, attempts: i };
      if (shot.stable) {
        fs.copyFileSync(tmp, out);
        replaced = true;
        warn(
          'the screen changed while the hierarchy was read (launch or splash frame?): using the later frame',
        );
      }
      await sleep((opts.backoffMs ?? 1500) * i);
    }
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  throw new Error(
    `${path.basename(path.dirname(out))}: the screen never settled after the hierarchy was read (${attempts} attempts); ` +
      'the app may be stuck on a splash or loading screen',
  );
}

export const routeUrl = (scheme: string, route: string) => `${scheme}://${route.replace(/^\/+/, '')}`;

/** Makes sure `<scheme>://` opens without the system prompt (one Maestro accept, remembered by iOS). */
export async function ensureSchemeApproved(d: Device, scheme: string, bundleId: string): Promise<void> {
  if (await schemeApproved(d, scheme, bundleId)) return;
  step(`approving ${scheme}:// once through Maestro (iOS asks "Open in …?" the first time)`);
  const r = await runFlow(d.udid, approvalFlow(bundleId, routeUrl(scheme, '')));
  if (r.code !== 0 || !(await schemeApproved(d, scheme, bundleId))) {
    warn(`could not confirm the deep-link approval for ${scheme}:// (maestro exit ${r.code})`);
  }
}

export type Side = 'original' | 'native';

/** Terminates both apps (no "◀ App" breadcrumb), opens `screen` in one of them, captures a stable frame. */
export async function captureScreen(
  cfg: RwaConfig,
  d: Device,
  side: Side,
  screen: ScreenConfig,
  out: string,
): Promise<StableShot> {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await terminate(d.udid, cfg.original.bundleId);
  await terminate(d.udid, cfg.native.bundleId);
  const navigate = async () => {
    if (side === 'original') {
      await ensureSchemeApproved(d, cfg.original.scheme, cfg.original.bundleId);
      const route = screen.route.replace(/^\/+/, '');
      if (route === '') {
        await launch(d.udid, cfg.original.bundleId);
      } else {
        await openUrl(d.udid, routeUrl(cfg.original.scheme, route));
      }
    } else {
      const route = screen.nativeRoute ?? screen.route;
      if (cfg.native.routeMode === 'deeplink') {
        if (!cfg.native.scheme) throw new Error('native.routeMode "deeplink" needs native.scheme');
        await ensureSchemeApproved(d, cfg.native.scheme, cfg.native.bundleId);
        await openUrl(d.udid, routeUrl(cfg.native.scheme, route));
      } else {
        await launch(
          d.udid,
          cfg.native.bundleId,
          routeKeys().flatMap((k) => [`-${k}`, route]),
        );
      }
    }
  };
  await navigate();
  const bundleId = side === 'original' ? cfg.original.bundleId : cfg.native.bundleId;
  let shot = await stableShot(d.udid, out, cfg.settleTimeout);
  // A crashed or exited app leaves a perfectly stable home screen behind. Relaunch and navigate once.
  if (!(await isRunning(d.udid, bundleId))) {
    warn(`${side} ${screen.name}: ${bundleId} is not running (home screen?); relaunching once`);
    await terminate(d.udid, bundleId);
    await navigate();
    shot = await stableShot(d.udid, out, cfg.settleTimeout);
    if (!(await isRunning(d.udid, bundleId)))
      throw new Error(
        `${side} ${screen.name}: ${bundleId} is not running after a relaunch; the capture would show the home screen, not the app`,
      );
  }
  shot = await ensureNotBlank(shot, { screen: screen.name, side }, () =>
    stableShot(d.udid, out, cfg.settleTimeout),
  );
  // the frame counts only if it is the screen that was asked for (screen.expect); the trees are kept next to the frame
  const evidence = (tree: unknown, attempt: number) =>
    fs.writeFileSync(out.replace(/\.png$/, `-expect-${attempt}.json`), JSON.stringify(tree));
  await ensureExpectedScreen(
    screen.expect,
    { screen: screen.name, side },
    {
      read: () => hierarchy(d.udid),
      reopen: async () => {
        await terminate(d.udid, bundleId);
        await navigate();
        shot = await ensureNotBlank(
          await stableShot(d.udid, out, cfg.settleTimeout),
          { screen: screen.name, side },
          () => stableShot(d.udid, out, cfg.settleTimeout),
        );
      },
      save: evidence,
      warn,
    },
  );
  if (!shot.stable)
    warn(`${side} ${screen.name}: screen did not settle in ${cfg.settleTimeout}s (animation?)`);
  return shot;
}

export function nativeAppPath(cfg: RwaConfig): string {
  return resolvePath(cfg, cfg.native.app);
}
