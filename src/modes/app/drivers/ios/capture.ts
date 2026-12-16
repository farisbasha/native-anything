import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { PNG } from 'pngjs';

import type { RwaConfig, ScreenConfig } from '../../../../core/config.js';
import { resolvePath } from '../../../../core/config.js';
import { routeKeys } from '../../../../core/legacy-names.js';
import { sleep } from '../../../../core/util/exec.js';
import { step, warn } from '../../../../core/util/log.js';
import { dominantShare, lumaStdDev } from '../../../../core/util/png.js';
import { approvalFlow, runFlow } from './maestro.js';
import { type Device, isRunning, launch, openUrl, schemeApproved, screenshot, terminate } from './simctl.js';

export interface StableShot {
  file: string;
  captures: number;
  stable: boolean;
  ms: number;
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
  if (!shot.stable)
    warn(`${side} ${screen.name}: screen did not settle in ${cfg.settleTimeout}s (animation?)`);
  return shot;
}

export function nativeAppPath(cfg: RwaConfig): string {
  return resolvePath(cfg, cfg.native.app);
}
