import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { PNG } from 'pngjs';

import type { RwaConfig, ScreenConfig } from '../../../../core/config.js';
import { routeKeys } from '../../../../core/legacy-names.js';
import { sleep } from '../../../../core/util/exec.js';
import { warn } from '../../../../core/util/log.js';
import { dominantShare, lumaStdDev } from '../../../../core/util/png.js';
import type { Adb } from './adb.js';

export interface StableShot {
  file: string;
  captures: number;
  stable: boolean;
  ms: number;
}

/** A cold launch is black and a splash is one colour with a logo: neither may count as a settled frame. */
export function isBlankFrame(img: PNG): boolean {
  return lumaStdDev(img) < 0.01 || dominantShare(img) > 0.985;
}

/**
 * Screenshots until `needed` consecutive captures are identical and not blank (same rule as the
 * iOS driver). Android has no `simctl io`; frames come from `adb exec-out screencap -p`.
 */
export async function stableShot(
  adb: Adb,
  out: string,
  timeoutS = 25,
  gapMs = 600,
  needed = 3,
  launchWaitMs = 800,
): Promise<StableShot> {
  const start = Date.now();
  let prev = '';
  let same = 0;
  let n = 0;
  let last: Buffer | null = null;
  await sleep(launchWaitMs);
  while (Date.now() - start < timeoutS * 1000) {
    const png = await adb.screenshot();
    last = png;
    n++;
    const img = PNG.sync.read(png);
    const blank = isBlankFrame(img);
    const hash = crypto.createHash('sha1').update(img.data).digest('hex');
    same = !blank && hash === prev ? same + 1 : 0;
    if (same >= needed - 1) {
      fs.writeFileSync(out, png);
      return { file: out, captures: n, stable: true, ms: Date.now() - start };
    }
    prev = blank ? '' : hash;
    await sleep(gapMs);
  }
  if (last) fs.writeFileSync(out, last);
  return { file: out, captures: n, stable: false, ms: Date.now() - start };
}

export const routeUrl = (scheme: string, route: string) => `${scheme}://${route.replace(/^\/+/, '')}`;

export type Side = 'original' | 'native';

/** Force-stops both apps, opens `screen` in one of them (cold), captures a stable frame. */
export async function captureScreen(
  cfg: RwaConfig,
  adb: Adb,
  side: Side,
  screen: ScreenConfig,
  out: string,
): Promise<StableShot> {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (await adb.isLocked()) {
    throw new Error(
      'the device shows its lock screen; dismiss it (a PIN cannot be dismissed over adb) and rerun',
    );
  }
  await adb.terminate(cfg.original.bundleId);
  await adb.terminate(cfg.native.bundleId);
  if (side === 'original') {
    const route = screen.route.replace(/^\/+/, '');
    if (route === '') await adb.launch(cfg.original.bundleId);
    else await adb.openUrl(cfg.original.bundleId, routeUrl(cfg.original.scheme, route));
  } else {
    const route = screen.nativeRoute ?? screen.route;
    if (cfg.native.routeMode === 'deeplink') {
      if (!cfg.native.scheme) throw new Error('native.routeMode "deeplink" needs native.scheme');
      await adb.openUrl(cfg.native.bundleId, routeUrl(cfg.native.scheme, route));
    } else {
      // Intent extra `RwaRoute` (the Android twin of the iOS `-RwaRoute` launch argument).
      await adb.launch(cfg.native.bundleId, Object.fromEntries(routeKeys().map((k) => [k, route])));
    }
  }
  const shot = await stableShot(adb, out, cfg.settleTimeout, 600, 3, cfg.launchWaitMs ?? 800);
  if (!shot.stable)
    warn(`${side} ${screen.name}: screen did not settle in ${cfg.settleTimeout}s (animation?)`);
  return shot;
}
