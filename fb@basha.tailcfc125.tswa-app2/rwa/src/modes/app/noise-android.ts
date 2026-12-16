import fs from 'node:fs';
import path from 'node:path';

import { type NativeAnyConfig, screenByName } from '../../core/config.js';
import { c, info, step } from '../../core/util/log.js';
import { captureScreen } from './drivers/android/capture.js';
import { elementsToHierarchy } from './drivers/android/uidump.js';
import { measureNoiseFloor, noiseFile } from './noise.js';
import { formatNoise, type NoiseCommandOptions } from './noise-cmd.js';
import {
  type AndroidSession,
  elementsNow,
  ensureOriginalAndroid,
  openAndroidSession,
  seedAndroid,
} from './run-android.js';

/** `rwa parity --noise-floor` on an Android device: capture the original N times per screen and derive thresholds. */
export async function noiseFloorAndroid(
  cfg: NativeAnyConfig,
  names: string[],
  opts: NoiseCommandOptions = {},
): Promise<number> {
  const screens = names.length ? names.map((n) => screenByName(cfg, n)) : cfg.screens;
  // The floor is measured with the device's real scale and bar heights, read when the session opens.
  let session: AndroidSession | undefined;
  if (!opts.offline) session = await openAndroidSession(cfg);
  else if (!cfg.scale || !cfg.statusBarPt)
    throw new Error(
      '--offline on Android needs "scale" and "statusBarPt" in the config (dp per px of the device)',
    );
  const capture = session
    ? async (screen: (typeof screens)[number], n: number, dir: string) => {
        const s = session as AndroidSession;
        await ensureOriginalAndroid(s);
        await seedAndroid(s);
        step(`noise capture ${n} of ${screen.name}`);
        fs.mkdirSync(dir, { recursive: true });
        await captureScreen(s.cfg, s.adb, 'original', screen, path.join(dir, 'original.png'));
        fs.writeFileSync(
          path.join(dir, 'original-hierarchy.json'),
          JSON.stringify(
            elementsToHierarchy(await elementsNow(s, screen), {
              w: s.screen.w / s.cfg.scale,
              h: s.screen.h / s.cfg.scale,
            }),
          ),
        );
      }
    : undefined;
  const effective = session ? session.cfg : cfg;
  const result = await measureNoiseFloor(effective, screens, { capture, captures: opts.captures });
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else console.log(formatNoise(result));
  info(`${c.green('wrote')} ${noiseFile(cfg)}`);
  return result.unstable.length ? 2 : 0;
}
