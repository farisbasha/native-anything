import type { NativeAnyConfig } from '../../../../core/config.js';
import { sh } from '../../../../core/util/exec.js';
import { step } from '../../../../core/util/log.js';

/** Runs the native app's build command (e.g. a swiftc fast path or xcodebuild). */
export async function buildNative(
  cfg: NativeAnyConfig,
): Promise<{ ok: boolean; seconds: number; log: string }> {
  if (!cfg.native.build) return { ok: true, seconds: 0, log: 'no build command configured' };
  step(`native build: ${cfg.native.build}`);
  const r = await sh(cfg.native.build, { cwd: cfg.root, timeoutMs: 30 * 60 * 1000 });
  return { ok: r.code === 0, seconds: Math.round(r.ms / 1000), log: (r.stdout + r.stderr).slice(-8000) };
}
