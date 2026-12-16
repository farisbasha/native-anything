import type { NativeAnyConfig } from '../../../../core/config.js';

/**
 * TODO(profile): build and install the {{framework}} app so it can be opened on the driver's device.
 * Mirror `rn-expo/build.ts` (original app) or `swiftui/build.ts` (native app): run the build command
 * with `sh`, return `{ ok, seconds, log }`, keep the last 8000 characters of the log.
 */
export async function build{{pascal}}(
  _cfg: NativeAnyConfig,
): Promise<{ ok: boolean; seconds: number; log: string }> {
  throw new Error('profile {{framework}}: build is not implemented yet');
}
