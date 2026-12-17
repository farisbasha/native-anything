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
import { type CursorPhase, cursorVisibleFrame, focusedEditable } from './cursor.js';
import { parseUiDump } from './uidump.js';

export interface StableShot {
  file: string;
  captures: number;
  stable: boolean;
  ms: number;
  /** Phase of a focused field's cursor in the kept frame (see cursor.ts); absent when the step did not run. */
  cursor?: CursorPhase;
  /** Android: the screen was opened a second time because another app was in front after the first launch. */
  reopened?: true;
  /** Android: the package still in front instead of the app under test when the kept frame was taken. */
  notInFront?: string;
}

/**
 * After a capture: when the screen has a focused editable field, retakes until its cursor is in the visible phase and
 * keeps that frame (cursor.ts). The same step runs for the original and the port.
 */
export async function withVisibleCursor(adb: Adb, shot: StableShot): Promise<StableShot> {
  const box = focusedEditable(parseUiDump(await adb.uiDump().catch(() => '')));
  if (!box || !fs.existsSync(shot.file)) return { ...shot, cursor: 'none' };
  const r = await cursorVisibleFrame(() => adb.screenshot(), fs.readFileSync(shot.file), box);
  fs.writeFileSync(shot.file, r.png);
  return { ...shot, captures: shot.captures + r.frames - 1, cursor: r.phase };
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

/**
 * Force-stops both apps, opens `screen` in one of them (cold), captures a stable frame. The app under test must be the window
 * on screen (the root of a uiautomator dump, the same source as the element tree) when the frame is taken: a launch that
 * ends on the launcher or another app (a crash on start, a lost intent) is
 * opened once more (`reopened`). If it still is not in front, the shot says which package is (`notInFront`) and the last
 * crash log lines are printed; the caller fails the screen instead of judging a picture of another app (#462). When the
 * focused window cannot be read the capture goes on as before.
 */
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
  const want = side === 'original' ? cfg.original.bundleId : cfg.native.bundleId;
  const open = async () => {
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
    return stableShot(adb, out, cfg.settleTimeout, 600, 3, cfg.launchWaitMs ?? 800);
  };
  let raw = await open();
  let front = await adb.focusedPackage();
  let reopened = false;
  if (front && front !== want) {
    warn(`${side} ${screen.name}: ${front} is in front instead of ${want}; opening the screen again`);
    reopened = true;
    raw = await open();
    front = await adb.focusedPackage();
  }
  const away = front && front !== want ? front : undefined;
  if (away) {
    const crash = (await adb.sh('logcat -b crash -d -t 30').catch(() => '')).trim();
    warn(
      `${side} ${screen.name}: ${want} is not in front after opening ${screen.route} twice (${away} is); ` +
        'the screen fails without being judged. Did the app crash on start?' +
        (crash ? `\nlast crash log lines:\n${crash.split('\n').slice(-15).join('\n')}` : ''),
    );
  }
  const shot = await withVisibleCursor(adb, raw);
  if (!shot.stable)
    warn(`${side} ${screen.name}: screen did not settle in ${cfg.settleTimeout}s (animation?)`);
  return { ...shot, ...(reopened ? { reopened: true as const } : {}), ...(away ? { notInFront: away } : {}) };
}

/**
 * The reason that fails a screen whose capture showed another app (`notInFront` of either side), or null. The pixels of such
 * a capture compare the wrong app, so the screen is a failure of the run, never a verdict on the port.
 */
export function notInFrontReason(original: string | undefined, native: string | undefined): string | null {
  const side = (who: string, pkg: string | undefined) =>
    pkg ? `the ${who} was not in front when its frame was taken (${pkg} was)` : null;
  const parts = [side('original', original), side('port', native)].filter((x): x is string => x !== null);
  return parts.length
    ? `${parts.join('; ')}: the capture shows another app, so this screen is not judged (did the app crash on start?)`
    : null;
}
