import { run } from '../../core/util/exec.js';
import type { Check } from './doctor.js';
import { findAdb, listDevices } from './drivers/android/adb.js';

/** Checks for Android app mode: adb, an online device, a usable screen. (Builds happen elsewhere.) */
export async function doctorAndroid(device?: string): Promise<Check[]> {
  const checks: Check[] = [];
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  checks.push({ name: 'Node.js >= 20', ok: nodeMajor >= 20, required: true, detail: process.versions.node });
  const adb = findAdb();
  checks.push({
    name: 'adb',
    ok: !!adb,
    required: true,
    detail: adb ?? 'not found',
    fix: 'Install Android platform-tools; set ANDROID_HOME or ADB',
  });
  if (!adb) return checks;
  const v = await run(adb, ['version'], { timeoutMs: 15_000 });
  checks[checks.length - 1].detail = `${adb} (${v.stdout.split('\n')[0]})`;
  let devices: Awaited<ReturnType<typeof listDevices>> = [];
  try {
    devices = await listDevices(adb);
  } catch {
    /* reported below */
  }
  const online = devices.filter((d) => d.state === 'device');
  const want = device ? online.find((d) => d.serial === device || d.model === device) : online[0];
  checks.push({
    name: device ? `device "${device}"` : 'Android device online',
    ok: !!want,
    required: true,
    detail: want
      ? `${want.serial} ${want.model ?? ''}`.trim()
      : `adb sees: ${devices.map((d) => `${d.serial} (${d.state})`).join(', ') || 'no devices'}`,
    fix: 'Connect a device with USB debugging on (or `adb connect <ip>:5555`), accept the RSA prompt',
  });
  checks.push({
    name: 'several devices online',
    ok: online.length <= 1 || !!device,
    required: false,
    detail: online.length > 1 && !device ? 'set "device" in the config to pick one' : 'ok',
  });
  return checks;
}
