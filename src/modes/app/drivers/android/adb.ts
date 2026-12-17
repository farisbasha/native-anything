import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { sleep } from '../../../../core/util/exec.js';
import { parseUiDump, type UiNode } from './uidump.js';

/** Result of one adb call. `out` is raw bytes: `exec-out screencap` is binary. */
export interface AdbResult {
  code: number;
  out: Buffer;
  err: string;
}

/** One adb invocation (args after the binary and `-s <serial>`). Injectable so tests need no device. */
export type AdbExec = (args: string[], timeoutMs?: number) => Promise<AdbResult>;

export interface AdbDevice {
  serial: string;
  state: string;
  model?: string;
  product?: string;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** Looks for adb: `ADB`, then ANDROID_HOME / ANDROID_SDK_ROOT, then PATH, then the usual SDK folders. */
export function findAdb(env: NodeJS.ProcessEnv = process.env): string | null {
  const candidates: string[] = [];
  if (env.ADB) candidates.push(env.ADB);
  for (const k of ['ANDROID_HOME', 'ANDROID_SDK_ROOT']) {
    if (env[k]) candidates.push(path.join(env[k] as string, 'platform-tools', 'adb'));
  }
  for (const d of (env.PATH ?? '').split(path.delimiter)) if (d) candidates.push(path.join(d, 'adb'));
  const home = os.homedir();
  candidates.push(
    path.join(home, 'Library', 'Android', 'sdk', 'platform-tools', 'adb'),
    path.join(home, 'Android', 'Sdk', 'platform-tools', 'adb'),
  );
  return candidates.find((f) => fs.existsSync(f)) ?? null;
}

export function spawnAdb(adbPath: string, serial: string | null): AdbExec {
  return (args, timeoutMs = 60_000) =>
    new Promise((resolve) => {
      const full = serial ? ['-s', serial, ...args] : args;
      const child = spawn(adbPath, full, { stdio: ['ignore', 'pipe', 'pipe'] });
      const out: Buffer[] = [];
      let err = '';
      const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
      child.stdout.on('data', (d: Buffer) => out.push(d));
      child.stderr.on('data', (d: Buffer) => {
        err += d.toString();
      });
      child.on('error', (e) => {
        clearTimeout(timer);
        resolve({ code: 127, out: Buffer.concat(out), err: err + String(e) });
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({ code: code ?? 1, out: Buffer.concat(out), err });
      });
    });
}

/** Parses `adb devices -l`. */
export function parseDevices(text: string): AdbDevice[] {
  const out: AdbDevice[] = [];
  for (const line of text.split('\n').slice(1)) {
    const m = /^(\S+)\s+(device|offline|unauthorized|authorizing|recovery|no permissions)\b(.*)$/.exec(
      line.trim(),
    );
    if (!m) continue;
    const kv = Object.fromEntries(
      [...m[3].matchAll(/(\w+):(\S+)/g)].map((x) => [x[1], x[2]] as [string, string]),
    );
    out.push({ serial: m[1], state: m[2], model: kv.model, product: kv.product });
  }
  return out;
}

/** Lists devices (does not need a serial). */
export async function listDevices(adbPath: string): Promise<AdbDevice[]> {
  const r = await spawnAdb(adbPath, null)(['devices', '-l'], 15_000);
  if (r.code !== 0) throw new Error(`adb devices failed: ${r.err.trim()}`);
  return parseDevices(r.out.toString());
}

/** Resolves a serial, a model name or "" (the only online device). */
export async function resolveDevice(adbPath: string, want: string): Promise<AdbDevice> {
  const all = await listDevices(adbPath);
  const online = all.filter((d) => d.state === 'device');
  const hit = want
    ? online.find((d) => d.serial === want || d.model === want.replace(/\s+/g, '_'))
    : online.length === 1
      ? online[0]
      : undefined;
  if (hit) return hit;
  const names = all.map((d) => `${d.serial} (${d.state})`).join(', ') || 'none';
  if (!want && online.length > 1) {
    throw new Error(`several devices are online (${names}); set "device" to a serial in the config`);
  }
  throw new Error(`no online Android device "${want || 'any'}". adb sees: ${names}`);
}

/** `wm size` / `wm density`: the override line wins over the physical one. */
export function parseWmSize(text: string): { w: number; h: number } | null {
  const lines = text.split('\n');
  const line = lines.find((l) => /^Override size/i.test(l)) ?? lines.find((l) => /^Physical size/i.test(l));
  const m = /(\d+)x(\d+)/.exec(line ?? '');
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

export function parseWmDensity(text: string): number | null {
  const lines = text.split('\n');
  const line =
    lines.find((l) => /^Override density/i.test(l)) ?? lines.find((l) => /^Physical density/i.test(l));
  const m = /(\d+)/.exec(line ?? '');
  return m ? Number(m[1]) : null;
}

/** Last `package/.Activity` line of `cmd package resolve-activity --brief`. */
export function parseResolvedActivity(text: string): string | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[\w.]+\/[\w.$]+$/.test(l));
  return lines.length ? lines[lines.length - 1] : null;
}

/**
 * Package of the app on screen, from a uiautomator dump: the package of its first (root) node, the window the dump (and so
 * the element tree the judge reads) shows. Null when the dump has no node with a package.
 */
export function parseFocusedPackage(xml: string): string | null {
  const m = /<node\s[^>]*?\bpackage="([^"]+)"/.exec(xml);
  return m ? m[1] : null;
}

/**
 * Status bar and navigation bar heights in px from `dumpsys window` InsetsSource lines. Android 13
 * writes `type=ITYPE_STATUS_BAR frame=[0,0][1080,65]`, Android 14+ `type=statusBars frame=[...]`.
 * One UI keeps the system bars out of the uiautomator dump, so this is the reliable source.
 */
export function parseInsets(text: string, screenH: number): { top: number; bottom: number } | null {
  const frame = (names: string): number[] | null => {
    const m = new RegExp(
      `InsetsSource[^\\n]*type=(?:ITYPE_)?(?:${names})[^\\n]*?frame=\\[(-?\\d+),(-?\\d+)\\]\\[(-?\\d+),(-?\\d+)\\]`,
      'i',
    ).exec(text);
    return m ? m.slice(1, 5).map(Number) : null;
  };
  const top = frame('STATUS_BAR|statusBars');
  const nav = frame('NAVIGATION_BAR|navigationBars');
  if (!top && !nav) return null;
  return { top: top ? top[3] : 0, bottom: nav && nav[3] >= screenH - 1 ? screenH - nav[1] : 0 };
}

/** What `prepare` changed on the device, so `restore` can put it back (night yes, font 1.0 on the shared A22). */
export interface DeviceState {
  serial: string;
  night: string;
  fontScale: string;
  demoAllowed: string;
  savedAt: string;
}

/** The standard Android demo-mode commands: fixed clock 9:41, full wifi + cell, full battery, no notifications. */
export const DEMO_COMMANDS: string[][] = [
  ['enter'],
  ['clock', '-e', 'hhmm', '0941'],
  ['network', '-e', 'wifi', 'show', '-e', 'level', '4', '-e', 'fully', 'true'],
  ['network', '-e', 'mobile', 'show', '-e', 'datatype', 'none', '-e', 'level', '4', '-e', 'fully', 'true'],
  ['network', '-e', 'sims', '-e', 'level', '1'],
  ['network', '-e', 'nosim', 'hide'],
  ['battery', '-e', 'level', '100', '-e', 'plugged', 'false'],
  ['notifications', '-e', 'visible', 'false'],
  ['status', '-e', 'volume', 'hide'],
  ['status', '-e', 'bluetooth', 'hide'],
  ['status', '-e', 'location', 'hide'],
];

/** `targetSdk=NN` from `dumpsys package <pkg>`, or null. */
export function parseTargetSdk(dumpsys: string): number | null {
  const m = /\btargetSdk=(\d+)/.exec(dumpsys);
  return m ? Number(m[1]) : null;
}

/**
 * The system warning Android shows over an application whose targetSdk is below the device's minimum supported one
 * ("This app was built for an older version of Android"): a dialog of package `android` with an OK button
 * (`android:id/button1`). Returns the centre of that button in device pixels, or null when the dump does not hold it.
 */
export function oldTargetWarningButton(nodes: UiNode[]): { x: number; y: number } | null {
  if (!nodes.some((n) => n.pkg === 'android' && /older version of Android/i.test(n.text))) return null;
  const ok = nodes.find((n) => n.pkg === 'android' && n.id === 'android:id/button1');
  return ok ? { x: Math.round(ok.x + ok.w / 2), y: Math.round(ok.y + ok.h / 2) } : null;
}

/** `adb install` refused an update signed with another key (the installed copy came from another build machine or key). */
export function isSignatureMismatch(text: string): boolean {
  return /INSTALL_FAILED_UPDATE_INCOMPATIBLE/.test(text);
}

export class Adb {
  constructor(
    readonly serial: string,
    private readonly exec: AdbExec,
  ) {}

  static async open(want: string, adbPath = findAdb()): Promise<Adb> {
    if (!adbPath) {
      throw new Error('adb not found: set ADB or ANDROID_HOME, or put platform-tools on PATH');
    }
    const d = await resolveDevice(adbPath, want);
    return new Adb(d.serial, spawnAdb(adbPath, d.serial));
  }

  async sh(cmd: string, timeoutMs = 60_000): Promise<string> {
    const r = await this.exec(['shell', cmd], timeoutMs);
    return r.out.toString();
  }

  private async must(args: string[], timeoutMs?: number): Promise<string> {
    const r = await this.exec(args, timeoutMs);
    if (r.code !== 0) {
      throw new Error(`adb ${args.join(' ')} failed (${r.code}): ${r.err.trim() || r.out.toString().trim()}`);
    }
    return r.out.toString();
  }

  async install(apk: string): Promise<void> {
    if (!fs.existsSync(apk)) throw new Error(`apk not found: ${apk}`);
    const out = await this.must(['install', '-r', '-t', '-d', apk], 300_000);
    if (!/Success/.test(out)) throw new Error(`adb install failed: ${out.trim()}`);
  }

  /**
   * Installs the PORT (`pkg` is its package). When the installed copy is signed with another key, `adb install -r` refuses the
   * update and the old build would be captured (#462 lane, planted-defect run 50156961808): then the port is uninstalled and
   * installed again. Only for the port, never the original: its data is seeded again before every capture.
   */
  async installPort(apk: string, pkg: string): Promise<'installed' | 'reinstalled'> {
    try {
      await this.install(apk);
      return 'installed';
    } catch (e) {
      if (!isSignatureMismatch(String((e as Error).message))) throw e;
      await this.must(['uninstall', pkg], 120_000);
      await this.install(apk);
      return 'reinstalled';
    }
  }

  async isInstalled(pkg: string): Promise<boolean> {
    return /^package:/m.test(await this.sh(`pm path ${pkg}`));
  }

  async terminate(pkg: string): Promise<void> {
    await this.sh(`am force-stop ${pkg}`);
  }

  async launcherActivity(pkg: string): Promise<string> {
    const out = await this.sh(
      `cmd package resolve-activity --brief -c android.intent.category.LAUNCHER ${pkg}`,
    );
    const a = parseResolvedActivity(out);
    if (!a) throw new Error(`no launcher activity for ${pkg} (is it installed?)`);
    return a;
  }

  /** Cold start (`am start -S -W`), optionally with string extras (the native app's route). */
  async launch(pkg: string, extras: Record<string, string> = {}): Promise<void> {
    const comp = await this.launcherActivity(pkg);
    const ex = Object.entries(extras)
      .map(([k, v]) => `--es ${k} '${v}'`)
      .join(' ');
    const out = await this.sh(`am start -S -W -n ${comp} ${ex}`);
    if (/Error|Exception/i.test(out)) throw new Error(`am start failed: ${out.trim().slice(0, 300)}`);
  }

  /** Opens `scheme://route` inside `pkg` only (no chooser). */
  async openUrl(pkg: string, url: string): Promise<void> {
    const out = await this.sh(`am start -S -W -a android.intent.action.VIEW -d '${url}' ${pkg}`);
    if (/Error|Exception/i.test(out)) throw new Error(`deep link failed: ${out.trim().slice(0, 300)}`);
  }

  /**
   * An application that targets an SDK older than the device's minimum supported one (`ro.build.version.min_supported_target_sdk`,
   * 28 on Android 14) opens under a system warning dialog until someone taps OK once; Android then remembers it for that
   * package until it is uninstalled. This opens the application once, waits for the dialog and taps OK, so no capture shows it.
   * Nothing happens for an application with a recent target. Returns true when the warning was acknowledged here.
   * The application itself is not changed: raising its targetSdk would change how it looks (letterboxing, insets).
   */
  async acknowledgeOldTargetWarning(pkg: string, waitMs = 10_000): Promise<boolean> {
    const min = Number.parseInt(
      (await this.sh('getprop ro.build.version.min_supported_target_sdk')).trim(),
      10,
    );
    const target = parseTargetSdk(await this.sh(`dumpsys package ${pkg} | grep -m1 targetSdk=`));
    if (!Number.isFinite(min) || target === null || target >= min) return false;
    await this.launch(pkg);
    let acknowledged = false;
    for (const end = Date.now() + waitMs; Date.now() < end; ) {
      const ok = oldTargetWarningButton(parseUiDump(await this.uiDump().catch(() => '')));
      if (ok) {
        await this.sh(`input tap ${ok.x} ${ok.y}`);
        acknowledged = true;
        await sleep(800);
        continue; // check it is gone
      }
      if (acknowledged) break;
      await sleep(1000);
    }
    await this.terminate(pkg);
    if (acknowledged && oldTargetWarningButton(parseUiDump(await this.uiDump().catch(() => '')))) {
      throw new Error(`${pkg}: the old-target warning did not go away after tapping OK`);
    }
    return acknowledged;
  }

  /** PNG bytes from `exec-out screencap -p`; throws unless the bytes start with the PNG magic. */
  /** Package of the app on screen (`parseFocusedPackage` of a uiautomator dump), null when it cannot be read. */
  async focusedPackage(): Promise<string | null> {
    return parseFocusedPackage(await this.uiDump().catch(() => ''));
  }

  async screenshot(): Promise<Buffer> {
    const r = await this.exec(['exec-out', 'screencap', '-p'], 30_000);
    if (r.code !== 0 || r.out.length < 8 || !r.out.subarray(0, 4).equals(PNG_MAGIC)) {
      throw new Error(
        `screencap did not return a PNG (code ${r.code}, ${r.out.length} bytes): ${r.err.trim()}`,
      );
    }
    return r.out;
  }

  /** Raw uiautomator XML (trailing status text removed). */
  async uiDump(): Promise<string> {
    const r = await this.exec(['exec-out', 'uiautomator', 'dump', '/dev/tty'], 60_000);
    const text = r.out.toString();
    const start = text.indexOf('<?xml');
    const end = text.lastIndexOf('</hierarchy>');
    if (start < 0 || end < 0) {
      throw new Error(`uiautomator dump failed: ${(r.err || text).trim().slice(0, 300)}`);
    }
    return text.slice(start, end + '</hierarchy>'.length);
  }

  async size(): Promise<{ w: number; h: number }> {
    const s = parseWmSize(await this.sh('wm size'));
    if (!s) throw new Error('could not read `wm size`');
    return s;
  }

  async density(): Promise<number> {
    const d = parseWmDensity(await this.sh('wm density'));
    if (!d) throw new Error('could not read `wm density`');
    return d;
  }

  async insets(screenH: number): Promise<{ top: number; bottom: number } | null> {
    return parseInsets(await this.sh('dumpsys window | grep "InsetsSource type="'), screenH);
  }

  async night(): Promise<string> {
    return /Night mode:\s*(\w+)/i.exec(await this.sh('cmd uimode night'))?.[1].toLowerCase() ?? 'auto';
  }

  async setNight(mode: 'yes' | 'no' | 'auto'): Promise<void> {
    await this.sh(`cmd uimode night ${mode}`);
  }

  async setting(ns: 'system' | 'global' | 'secure', key: string): Promise<string> {
    return (await this.sh(`settings get ${ns} ${key}`)).trim();
  }

  async putSetting(ns: 'system' | 'global' | 'secure', key: string, value: string): Promise<void> {
    if (value === 'null') await this.sh(`settings delete ${ns} ${key}`);
    else await this.sh(`settings put ${ns} ${key} ${value}`);
  }

  async demo(commands = DEMO_COMMANDS): Promise<void> {
    await this.putSetting('global', 'sysui_demo_allowed', '1');
    for (const c of commands) {
      await this.sh(`am broadcast -a com.android.systemui.demo -e command ${c.join(' ')}`);
    }
  }

  async demoExit(): Promise<void> {
    await this.sh('am broadcast -a com.android.systemui.demo -e command exit');
  }

  /** Wake the screen and dismiss a swipe keyguard. A PIN keyguard cannot be dismissed: that is reported. */
  async wake(): Promise<void> {
    await this.sh('input keyevent KEYCODE_WAKEUP');
    await this.sh('wm dismiss-keyguard');
    await sleep(500);
  }

  async isLocked(): Promise<boolean> {
    return /mDreamingLockscreen=true|isStatusBarKeyguard=true|mShowingLockscreen=true/.test(
      await this.sh('dumpsys window | grep -E "mDreamingLockscreen|isStatusBarKeyguard|mShowingLockscreen"'),
    );
  }

  async saveState(): Promise<DeviceState> {
    return {
      serial: this.serial,
      night: await this.night(),
      fontScale: await this.setting('system', 'font_scale'),
      demoAllowed: await this.setting('global', 'sysui_demo_allowed'),
      savedAt: new Date().toISOString(),
    };
  }

  /** Light/dark, font 1.0, status-bar demo mode. Returns the state to restore (also see `restore`). */
  async prepare(appearance: 'light' | 'dark'): Promise<DeviceState> {
    const before = await this.saveState();
    await this.wake();
    await this.setNight(appearance === 'dark' ? 'yes' : 'no');
    await this.putSetting('system', 'font_scale', '1.0');
    await this.demo();
    return before;
  }

  async restore(s: DeviceState): Promise<void> {
    await this.demoExit();
    await this.putSetting('global', 'sysui_demo_allowed', s.demoAllowed);
    await this.putSetting('system', 'font_scale', s.fontScale);
    if (s.night === 'yes' || s.night === 'no' || s.night === 'auto') await this.setNight(s.night);
  }
}
