import type { NativeAnyConfig } from '../../../../core/config.js';
import { sh } from '../../../../core/util/exec.js';
import { step } from '../../../../core/util/log.js';

/**
 * Runs the Compose app's build command (e.g. `./gradlew assembleRelease`, or a script that builds
 * on a Linux box and copies the APK back). Gradle builds are heavy: the config decides where.
 */
export async function buildCompose(
  cfg: NativeAnyConfig,
): Promise<{ ok: boolean; seconds: number; log: string }> {
  if (!cfg.native.build) return { ok: true, seconds: 0, log: 'no build command configured' };
  step(`native build: ${cfg.native.build}`);
  const r = await sh(cfg.native.build, { cwd: cfg.root, timeoutMs: 60 * 60 * 1000 });
  return { ok: r.code === 0, seconds: Math.round(r.ms / 1000), log: (r.stdout + r.stderr).slice(-8000) };
}
