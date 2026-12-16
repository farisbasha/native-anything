import fs from 'node:fs';
import path from 'node:path';

import { type NativeAnyConfig, screenByName } from '../../core/config.js';
import { c, info, step } from '../../core/util/log.js';
import { captureScreen } from './drivers/ios/capture.js';
import { hierarchy } from './drivers/ios/maestro.js';
import { terminate } from './drivers/ios/simctl.js';
import { measureNoiseFloor, type NoiseFloorResult, noiseFile } from './noise.js';
import { ensureOriginal, openSession, type Session, seed } from './run.js';

export interface NoiseCommandOptions {
  captures?: number;
  /** Never touch the simulator: use the recorded captures only. */
  offline?: boolean;
  json?: boolean;
}

export function formatNoise(n: NoiseFloorResult): string {
  const lines = [
    `noise floor (${n.mode}): original vs itself, ${n.captures} captures, ${n.pairsPerScreen} pair(s) per screen`,
    ...n.screens.map(
      (s) =>
        `  ${s.screen.padEnd(12)} worst ink ${String(s.worstInkMatch).padEnd(6)}% cluster ${String(s.worstClusterPx).padEnd(5)} px²  frames ${s.worstFrameDeltaPt === null ? 'not captured' : `${s.worstFrameDeltaPt} pt`}`,
    ),
  ];
  if (n.unstable.length)
    lines.push(`  UNSTABLE (mask the changing region): ${n.unstable.join(', ')}; default thresholds kept`);
  else if (n.derived.adjustments.length) lines.push(...n.derived.adjustments.map((a) => `  threshold: ${a}`));
  else lines.push('  the default thresholds already clear the floor; nothing changed');
  return lines.join('\n');
}

/** `rwa parity --noise-floor`: capture the original N times per screen (or read recorded captures) and derive thresholds. */
export async function noiseFloorCommand(
  cfg: NativeAnyConfig,
  names: string[],
  opts: NoiseCommandOptions = {},
): Promise<number> {
  const screens = names.length ? names.map((n) => screenByName(cfg, n)) : cfg.screens;
  let session: Session | undefined;
  const capture = opts.offline
    ? undefined
    : async (screen: (typeof screens)[number], n: number, dir: string) => {
        session ??= await openSession(cfg);
        const s = session;
        await ensureOriginal(s);
        await seed(s);
        await terminate(s.device.udid, cfg.original.bundleId);
        step(`noise capture ${n} of ${screen.name}`);
        fs.mkdirSync(dir, { recursive: true });
        await captureScreen(cfg, s.device, 'original', screen, path.join(dir, 'original.png'));
        fs.writeFileSync(
          path.join(dir, 'original-hierarchy.json'),
          JSON.stringify(await hierarchy(s.device.udid)),
        );
      };
  const result = await measureNoiseFloor(cfg, screens, { capture, captures: opts.captures });
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else console.log(formatNoise(result));
  info(`${c.green('wrote')} ${noiseFile(cfg)}`);
  return result.unstable.length ? 2 : 0;
}
