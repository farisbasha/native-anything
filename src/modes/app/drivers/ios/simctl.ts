import fs from 'node:fs';
import path from 'node:path';

import { run, sleep } from '../../../../core/util/exec.js';
import { step } from '../../../../core/util/log.js';

export interface Device {
  udid: string;
  name: string;
  state: string;
  runtime: string;
  dataPath?: string;
}

async function simctl(args: string[], timeoutMs = 120_000) {
  return run('xcrun', ['simctl', ...args], { timeoutMs });
}

async function must(args: string[], timeoutMs?: number): Promise<string> {
  const r = await simctl(args, timeoutMs);
  if (r.code !== 0)
    throw new Error(`simctl ${args.join(' ')} failed (${r.code}): ${r.stderr.trim() || r.stdout.trim()}`);
  return r.stdout;
}

export async function listDevices(): Promise<Device[]> {
  const out = await must(['list', 'devices', '-j']);
  const json = JSON.parse(out) as { devices: Record<string, Array<Record<string, unknown>>> };
  const devices: Device[] = [];
  for (const [runtime, list] of Object.entries(json.devices)) {
    for (const d of list) {
      if (d.isAvailable === false) continue;
      devices.push({
        udid: String(d.udid),
        name: String(d.name),
        state: String(d.state),
        runtime: runtime.replace('com.apple.CoreSimulator.SimRuntime.', ''),
        dataPath: d.dataPath ? String(d.dataPath) : undefined,
      });
    }
  }
  return devices;
}

/** Finds a simulator by UDID or exact name (prefers a booted one, then the newest iOS runtime). */
export async function resolveDevice(nameOrUdid: string): Promise<Device> {
  const all = await listDevices();
  const hits = all.filter((d) => d.udid === nameOrUdid || d.name === nameOrUdid);
  if (hits.length === 0) {
    const names = [...new Set(all.filter((d) => d.runtime.startsWith('iOS')).map((d) => d.name))].slice(0, 8);
    throw new Error(`no simulator "${nameOrUdid}". Available: ${names.join(', ')}`);
  }
  hits.sort(
    (a, b) =>
      Number(b.state === 'Booted') - Number(a.state === 'Booted') || b.runtime.localeCompare(a.runtime),
  );
  return hits[0];
}

/** Boots headless (never opens Simulator.app) and waits until the device is ready. */
export async function boot(d: Device): Promise<void> {
  if (d.state !== 'Booted') {
    step(`booting ${d.name} (headless)`);
    const r = await simctl(['boot', d.udid]);
    if (r.code !== 0 && !/current state: Booted/i.test(r.stderr)) throw new Error(`boot failed: ${r.stderr}`);
  }
  await must(['bootstatus', d.udid, '-b'], 600_000);
  d.state = 'Booted';
}

export async function shutdown(udid: string): Promise<void> {
  await simctl(['shutdown', udid]);
}

/** Fixed status bar (9:41, full bars, charged) and an explicit appearance, so both apps match. */
export async function prepareDevice(udid: string, appearance: 'light' | 'dark'): Promise<void> {
  await simctl([
    'status_bar',
    udid,
    'override',
    '--time',
    '9:41',
    '--dataNetwork',
    'wifi',
    '--wifiMode',
    'active',
    '--wifiBars',
    '3',
    '--cellularMode',
    'active',
    '--cellularBars',
    '4',
    '--batteryState',
    'charged',
    '--batteryLevel',
    '100',
  ]);
  await simctl(['ui', udid, 'appearance', appearance]);
}

export async function install(udid: string, app: string): Promise<void> {
  if (!fs.existsSync(app)) throw new Error(`app not found: ${app}`);
  await must(['install', udid, app], 300_000);
}

export async function isInstalled(udid: string, bundleId: string): Promise<boolean> {
  const r = await simctl(['get_app_container', udid, bundleId, 'app']);
  return r.code === 0;
}

export async function terminate(udid: string, bundleId: string): Promise<void> {
  await simctl(['terminate', udid, bundleId]);
}

export async function launch(udid: string, bundleId: string, args: string[] = []): Promise<void> {
  await must(['launch', '--terminate-running-process', udid, bundleId, ...args]);
}

/** Retries: on a slow (virtualised) runner `simctl openurl` sometimes times out once (POSIX error 60). */
export async function openUrl(udid: string, url: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const r = await simctl(['openurl', udid, url]);
    if (r.code === 0) return;
    if (attempt >= 3)
      throw new Error(`simctl openurl ${url} failed (${r.code}): ${r.stderr.trim() || r.stdout.trim()}`);
    step(`openurl failed (attempt ${attempt}), retrying`);
    await sleep(5_000 * attempt);
  }
}

/** True when `launchctl list` (as printed by `simctl spawn <udid> launchctl list`) shows a live process for the app. */
export function parseAppRunning(launchctlList: string, bundleId: string): boolean {
  for (const line of launchctlList.split('\n')) {
    const cols = line.trim().split(/\s+/);
    const label = cols[2] ?? '';
    if (
      label.startsWith('UIKitApplication:') &&
      label.slice('UIKitApplication:'.length).split('[')[0] === bundleId
    ) {
      return /^\d+$/.test(cols[0] ?? '');
    }
  }
  return false;
}

/** Is the app's process alive? An app that exited or crashed leaves the SpringBoard home screen behind. */
export async function isRunning(udid: string, bundleId: string): Promise<boolean> {
  const r = await simctl(['spawn', udid, 'launchctl', 'list']);
  // Unknown output (no SpringBoard entry): do not guess, treat the app as running rather than fail a good capture.
  if (r.code !== 0 || !/SpringBoard/.test(r.stdout)) return true;
  return parseAppRunning(r.stdout, bundleId);
}

export async function screenshot(udid: string, file: string): Promise<void> {
  await must(['io', udid, 'screenshot', '--type=png', file]);
}

export async function appDataContainer(udid: string, bundleId: string): Promise<string | null> {
  const r = await simctl(['get_app_container', udid, bundleId, 'data']);
  return r.code === 0 ? r.stdout.trim() : null;
}

const APPROVAL_PLIST = 'Library/Preferences/com.apple.launchservices.schemeapproval.plist';

/**
 * Whether `simctl openurl <scheme>://` will open without the "Open in …?" prompt. iOS stores
 * the answer per scheme: `com.apple.CoreSimulator.CoreSimulatorBridge--><scheme>` => bundle id.
 */
export async function schemeApproved(d: Device, scheme: string, bundleId: string): Promise<boolean> {
  if (!d.dataPath) return false;
  const file = path.join(d.dataPath, APPROVAL_PLIST);
  if (!fs.existsSync(file)) return false;
  const r = await run('plutil', ['-convert', 'json', '-o', '-', file]);
  if (r.code !== 0) return false;
  const json = JSON.parse(r.stdout) as Record<string, string>;
  return json[`com.apple.CoreSimulator.CoreSimulatorBridge-->${scheme}`] === bundleId;
}

/**
 * Writes the approval entry directly. Works only while the device is shut down (the running
 * preferences daemon would overwrite it). Returns false if it could not be written.
 */
export async function preapproveScheme(d: Device, scheme: string, bundleId: string): Promise<boolean> {
  if (!d.dataPath || d.state === 'Booted') return false;
  const file = path.join(d.dataPath, APPROVAL_PLIST);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) {
    const r = await run('plutil', ['-create', 'binary1', file]);
    if (r.code !== 0) return false;
  }
  const key = `com.apple.CoreSimulator.CoreSimulatorBridge-->${scheme}`;
  // plutil key paths use dots as separators; escape them in the key
  const r = await run('plutil', ['-replace', key.replace(/\./g, '\\.'), '-string', bundleId, file]);
  return r.code === 0;
}

export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs: number,
  everyMs = 500,
): Promise<boolean> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check()) return true;
    await sleep(everyMs);
  }
  return false;
}
