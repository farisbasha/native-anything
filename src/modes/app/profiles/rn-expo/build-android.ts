import fs from 'node:fs';
import path from 'node:path';

import type { NativeAnyConfig } from '../../../../core/config.js';
import { resolvePath } from '../../../../core/config.js';
import { sh } from '../../../../core/util/exec.js';
import { step } from '../../../../core/util/log.js';
import { withBuildLock } from './build.js';

export interface AndroidBuildResult {
  ok: boolean;
  apk: string;
  seconds: number;
  log: string;
}

/**
 * Release APK of the original Expo app (JS bundle embedded, no Metro, no dev client launcher).
 * Uses `original.build` when set (for example a script that builds on another machine);
 * otherwise `expo prebuild -p android` and `./gradlew assembleRelease` in `original.project`,
 * arm64 only. Never `expo run:android` (starts Metro and a dev client).
 */
export async function buildOriginalAndroid(cfg: NativeAnyConfig): Promise<AndroidBuildResult> {
  const o = cfg.original;
  const apkRel = o.app || 'android/app/build/outputs/apk/release/app-release.apk';
  if (o.build) {
    step(`original build: ${o.build}`);
    const r = await withBuildLock(() => sh(o.build as string, { cwd: cfg.root, timeoutMs: 90 * 60 * 1000 }));
    return {
      ok: r.code === 0,
      apk: resolvePath(cfg, apkRel),
      seconds: Math.round(r.ms / 1000),
      log: (r.stdout + r.stderr).slice(-8000),
    };
  }
  if (!o.project)
    throw new Error('original.project (or original.build) is required to build the original app');
  const project = resolvePath(cfg, o.project);
  if (!fs.existsSync(path.join(project, 'package.json'))) throw new Error(`no package.json in ${project}`);
  step('expo prebuild -p android, then gradlew assembleRelease (arm64)');
  const line =
    'npx expo prebuild -p android --no-install && cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a';
  const r = await withBuildLock(() => sh(line, { cwd: project, timeoutMs: 90 * 60 * 1000 }));
  return {
    ok: r.code === 0,
    apk: path.join(project, 'android/app/build/outputs/apk/release/app-release.apk'),
    seconds: Math.round(r.ms / 1000),
    log: (r.stdout + r.stderr).slice(-8000),
  };
}
