import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import type { RwaConfig, ScreenConfig } from '../src/core/config.js';
import { type Adb, parseFocusedPackage } from '../src/modes/app/drivers/android/adb.js';
import { captureScreen } from '../src/modes/app/drivers/android/capture.js';

describe('parseFocusedPackage', () => {
  it('reads the package of the focused window', () => {
    const t = [
      '  mFocusedApp=ActivityRecord{c0 u0 dev.app/.MainActivity t17}',
      '  mCurrentFocus=Window{a3b749a u0 dev.app/dev.app.MainActivity}',
    ].join('\n');
    assert.equal(parseFocusedPackage(t), 'dev.app');
  });
  it('falls back to the focused app while no window has focus', () => {
    const t = [
      '  mCurrentFocus=null',
      '  mFocusedApp=ActivityRecord{c0 u0 com.google.android.apps.nexuslauncher/.NexusLauncherActivity t1}',
    ].join('\n');
    assert.equal(parseFocusedPackage(t), 'com.google.android.apps.nexuslauncher');
  });
  it('returns null when it cannot tell', () => {
    assert.equal(parseFocusedPackage('nothing here'), null);
  });
});

/** A fake device: every screenshot is a non-blank PNG; `front` says which package is in front after each launch. */
function fakeAdb(front: (launch: number) => string, crash = '') {
  const img = new PNG({ width: 20, height: 20 });
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = (i / 4) % 256;
    img.data[i + 3] = 255;
  }
  const png = PNG.sync.write(img);
  let launches = 0;
  const calls: string[] = [];
  const adb = {
    focusedPackage: async () => parseFocusedPackage(await adb.sh('dumpsys window')),
    isLocked: async () => false,
    terminate: async (p: string) => void calls.push(`stop ${p}`),
    openUrl: async (p: string, u: string) => {
      launches++;
      calls.push(`open ${p} ${u}`);
    },
    launch: async (p: string) => {
      launches++;
      calls.push(`launch ${p}`);
    },
    screenshot: async () => png,
    uiDump: async () => '',
    sh: async (cmd: string) => {
      if (cmd === 'dumpsys window') return `  mCurrentFocus=Window{1 u0 ${front(launches)}/x.Main}`;
      if (cmd.startsWith('logcat -b crash')) return crash;
      return '';
    },
  } as unknown as Adb & { sh: (c: string) => Promise<string> };
  return { adb, calls, launches: () => launches };
}

const cfg = {
  original: { bundleId: 'dev.rn', scheme: 'rn' },
  native: { bundleId: 'dev.port', routeMode: 'extra' },
  settleTimeout: 2,
  launchWaitMs: 0,
} as unknown as RwaConfig;
const screen = { name: 'habit', route: '/habit/h1' } as unknown as ScreenConfig;
const out = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-fg-')), 'shot.png');

describe('captureScreen: the app under test must be in front (#462)', () => {
  it('captures once when the app is in front', async () => {
    const f = fakeAdb(() => 'dev.rn');
    const shot = await captureScreen(cfg, f.adb, 'original', screen, out());
    assert.equal(shot.stable, true);
    assert.equal(f.launches(), 1);
  });

  it('opens the screen again once when another app is in front, and keeps the second capture', async () => {
    const f = fakeAdb((n) => (n === 1 ? 'com.google.android.apps.nexuslauncher' : 'dev.rn'));
    await captureScreen(cfg, f.adb, 'original', screen, out());
    assert.equal(f.launches(), 2);
  });

  it('stops with an error naming what is in front, never a capture of the launcher', async () => {
    const f = fakeAdb(
      () => 'com.google.android.apps.nexuslauncher',
      '--------- beginning of crash\nFATAL EXCEPTION: main\nProcess: dev.rn',
    );
    await assert.rejects(captureScreen(cfg, f.adb, 'original', screen, out()), (e: Error) => {
      assert.match(e.message, /dev\.rn is not in front/);
      assert.match(e.message, /nexuslauncher/);
      assert.match(e.message, /FATAL EXCEPTION/);
      return true;
    });
    assert.equal(f.launches(), 2);
  });

  it('checks the port the same way', async () => {
    const f = fakeAdb(() => 'com.google.android.apps.nexuslauncher');
    await assert.rejects(captureScreen(cfg, f.adb, 'native', screen, out()), /dev\.port is not in front/);
  });

  it('goes on when the focused window cannot be read', async () => {
    const f = fakeAdb(() => '');
    f.adb.sh = async () => '';
    const shot = await captureScreen(cfg, f.adb, 'native', screen, out());
    assert.equal(shot.stable, true);
    assert.equal(f.launches(), 1);
  });
});
