import path from 'node:path';

import type { NativeAnyConfig } from '../../../../core/config.js';
import { resolvePath } from '../../../../core/config.js';
import { sh } from '../../../../core/util/exec.js';
import { step } from '../../../../core/util/log.js';

export const FLUTTER_APK = 'build/app/outputs/flutter-apk/app-release.apk';
/** arm64 only: the same ABI the other Android profiles build, and the one the test phone runs. */
export const FLUTTER_BUILD_LINE = 'flutter build apk --release --target-platform android-arm64';

export interface FlutterBuildResult {
  ok: boolean;
  apk: string;
  seconds: number;
  log: string;
}

/**
 * Release APK of a Flutter app. Which side it builds is the caller's choice:
 *  - `original` (Flutter to Expo): `original.build` when set, else `flutter build apk` in `original.project`
 *  - `native` (Expo to Flutter): `native.build` when set (the usual `./build.sh`), else `flutter build apk` in the config folder
 * Flutter builds are heavy (Gradle plus the Dart compiler: minutes cold, 3 GB+ of caches). The config decides where
 * they run: a command that builds on another machine and copies the APK back works, and so does a CI artifact.
 */
export async function buildFlutter(
  cfg: NativeAnyConfig,
  side: 'original' | 'native',
): Promise<FlutterBuildResult> {
  const o = side === 'original' ? cfg.original : cfg.native;
  const project =
    side === 'original' && cfg.original.project ? resolvePath(cfg, cfg.original.project) : cfg.root;
  const apk = side === 'original' ? path.join(project, FLUTTER_APK) : resolvePath(cfg, cfg.native.app);
  const line = o.build ?? FLUTTER_BUILD_LINE;
  step(`${side} build (flutter): ${line}`);
  const r = await sh(line, { cwd: side === 'original' ? project : cfg.root, timeoutMs: 60 * 60 * 1000 });
  return {
    ok: r.code === 0,
    apk: side === 'original' && o.app ? resolvePath(cfg, o.app) : apk,
    seconds: Math.round(r.ms / 1000),
    log: (r.stdout + r.stderr).slice(-8000),
  };
}
