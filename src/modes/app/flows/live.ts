import fs from 'node:fs';

import type { RwaConfig } from '../../../core/config.js';
import { info, step, warn } from '../../../core/util/log.js';
import { readPng } from '../../../core/util/png.js';
import { type Element, extractElements } from '../comparators/frames.js';
import { stableShot as androidShot, withVisibleCursor } from '../drivers/android/capture.js';
import { waitForInsetsOn } from '../drivers/android/insets.js';
import { extractAndroidElements, parseUiDump } from '../drivers/android/uidump.js';
import { stableShot as iosShot } from '../drivers/ios/capture.js';
import { hierarchy, runFlow } from '../drivers/ios/maestro.js';
import { terminate } from '../drivers/ios/simctl.js';
import { buildAndInstallNative, ensureOriginal, openSession, seed } from '../run.js';
import {
  buildAndInstallNativeAndroid,
  ensureOriginalAndroid,
  openAndroidSession,
  seedAndroid,
} from '../run-android.js';
import { type FlowDriver, runFlowSide, type Side, type SideRun } from './run.js';
import type { FlowSpec } from './spec.js';

/**
 * Live runs: the platform drivers plus the loop "for each flow, for each app: reset, seed, run, capture". Needs a booted
 * simulator or a device and Maestro; unit tests cover everything above this file on recorded data, and hosted runs
 * (.github/workflows/ios-proof.yml, docs/flows.md "Evidence") exercise this file.
 */

export interface LiveOptions {
  cfg: RwaConfig;
  flows: FlowSpec[];
  outDir: string;
  build?: boolean;
  only?: Side;
}

const maestroLog = (r: { stdout: string; stderr: string }) => `${r.stdout}\n${r.stderr}`;

export async function runFlowsIos(o: LiveOptions): Promise<SideRun[]> {
  const s = await openSession(o.cfg);
  await ensureOriginal(s);
  await buildAndInstallNative(s, o.build !== false);
  const { cfg, device } = s;
  const driver: FlowDriver = {
    platform: 'ios',
    async runSegment(yaml) {
      const r = await runFlow(device.udid, yaml);
      return { ok: r.code === 0, log: maestroLog(r) };
    },
    async capture(png, hierFile) {
      const shot = await iosShot(device.udid, png, cfg.settleTimeout);
      const json = await hierarchy(device.udid);
      fs.writeFileSync(hierFile, JSON.stringify(json));
      const heightPt = readPng(png).height / cfg.scale;
      const elements: Element[] = extractElements(json, {
        topPt: cfg.statusBarPt,
        bottomPt: heightPt - cfg.homeIndicatorPt,
      });
      return { elements, stable: shot.stable };
    },
  };
  const runs: SideRun[] = [];
  for (const flow of o.flows)
    for (const side of ['original', 'native'] as const) {
      if (o.only && o.only !== side) continue;
      const appId = side === 'original' ? cfg.original.bundleId : cfg.native.bundleId;
      step(`flow ${flow.id} on the ${side} app`);
      await terminate(device.udid, cfg.original.bundleId);
      await terminate(device.udid, cfg.native.bundleId);
      s.seeded = false; // a flow changes data: every run starts from the seeded fixture
      await seed(s);
      runs.push(
        await runFlowSide(driver, flow, {
          appId,
          side,
          root: o.outDir,
          device: { scale: cfg.scale, statusBarPt: cfg.statusBarPt, homeIndicatorPt: cfg.homeIndicatorPt },
        }),
      );
    }
  return runs;
}

export async function runFlowsAndroid(o: LiveOptions): Promise<SideRun[]> {
  const s = await openAndroidSession(o.cfg);
  await ensureOriginalAndroid(s);
  await buildAndInstallNativeAndroid(s, o.build !== false);
  const { cfg, adb } = s;
  const driver: FlowDriver = {
    platform: 'android',
    async runSegment(yaml) {
      const r = await runFlow(adb.serial, yaml);
      return { ok: r.code === 0, log: maestroLog(r) };
    },
    async capture(png, hierFile, settle) {
      let settled: boolean | undefined;
      if (settle?.includes('insets')) {
        const w = await waitForInsetsOn(adb);
        settled = w.settled;
        if (!w.settled)
          warn(
            `the window did not get its system-bar insets in ${w.ms} ms (content top ${w.contentTop} px, status bar ${w.statusBar} px)`,
          );
      }
      const shot = await withVisibleCursor(adb, await androidShot(adb, png, cfg.settleTimeout));
      const xml = await adb.uiDump();
      fs.writeFileSync(hierFile, JSON.stringify({ format: 'uiautomator-xml', xml }));
      const elements = extractAndroidElements(parseUiDump(xml), cfg.scale, s.screen, {
        topPt: cfg.statusBarPt,
        bottomPt: s.screen.h / cfg.scale - cfg.homeIndicatorPt,
      });
      return { elements, stable: shot.stable, ...(settled === undefined ? {} : { settled }) };
    },
  };
  const runs: SideRun[] = [];
  for (const flow of o.flows)
    for (const side of ['original', 'native'] as const) {
      if (o.only && o.only !== side) continue;
      const appId = side === 'original' ? cfg.original.bundleId : cfg.native.bundleId;
      step(`flow ${flow.id} on the ${side} app`);
      await adb.terminate(cfg.original.bundleId);
      await adb.terminate(cfg.native.bundleId);
      s.seeded = false;
      await seedAndroid(s);
      runs.push(
        await runFlowSide(driver, flow, {
          appId,
          side,
          root: o.outDir,
          device: { scale: cfg.scale, statusBarPt: cfg.statusBarPt, homeIndicatorPt: cfg.homeIndicatorPt },
        }),
      );
    }
  return runs;
}

export async function runFlowsLive(o: LiveOptions): Promise<SideRun[]> {
  info(`flows: ${o.flows.map((f) => f.id).join(', ')} on ${o.cfg.platform}`);
  return o.cfg.platform === 'android' ? runFlowsAndroid(o) : runFlowsIos(o);
}
