import path from 'node:path';

import { type RwaConfig, screenByName } from '../../../core/config.js';
import { loadRuns, type RunRecord } from '../../../core/records.js';
import { info, step } from '../../../core/util/log.js';
import { applyVariantAndroid, restoreVariantAndroid } from '../drivers/android/appearance.js';
import { displayCalls, localeCalls, restoreDefaults, runCalls } from '../drivers/ios/appearance.js';
import { boot, prepareDevice, shutdown } from '../drivers/ios/simctl.js';
import { openSession, parity } from '../run.js';
import { openAndroidSession, parityAndroid, restoreAndroid } from '../run-android.js';
import { buildVariantsBlock, type VariantsBlock } from './report.js';
import { expandMatrix, type Variant } from './variants.js';

/** The config of one variant: same apps and screens, its own appearance and its own output folder (refs and runs). */
export function variantConfig(cfg: RwaConfig, v: Variant): RwaConfig {
  return { ...cfg, appearance: v.appearance, outDir: path.join(cfg.outDir, 'variants', v.id) };
}

/**
 * Variants whose appearance differs from the config's own while the config declares flats. Their flats (the surface
 * colours of the config's appearance) keep the variant: the judge's flats guard then fails every screen of it with a
 * config error instead of judging dark captures with light surface colours. Prove such an appearance with its own
 * config (for example `rewrite-anything.dark.config.json`).
 */
export function flatsAppearanceWarnings(cfg: RwaConfig, variants: Variant[]): string[] {
  if (!Array.isArray(cfg.flats) || cfg.flats.length === 0) return [];
  return variants
    .filter((v) => v.appearance !== cfg.appearance)
    .map(
      (v) =>
        `${v.id}: the config's flats (${(cfg.flats as string[]).join(', ')}) are its ${cfg.appearance} surfaces; in ${v.appearance} ` +
        'they match no surface, so the flats guard fails every screen of this variant with a config error. ' +
        `Prove ${v.appearance} with its own config (its own flats) instead.`,
    );
}

export const variantsOf = (cfg: RwaConfig, only?: string[]): Variant[] => {
  const all = expandMatrix(cfg.matrix, cfg.appearance);
  if (!only?.length) return all;
  const picked = all.filter((v) => only.includes(v.id));
  const missing = only.filter((id) => !all.some((v) => v.id === id));
  if (missing.length)
    throw new Error(`unknown variant(s) ${missing.join(', ')} (known: ${all.map((v) => v.id).join(', ')})`);
  return picked;
};

export interface MatrixRunOptions {
  screens?: string[];
  variants?: string[];
  build?: boolean;
  refresh?: boolean;
}

/** Reads the runs of every variant from disk (what `rwa matrix run` wrote) into the report block. */
export function matrixBlockFromDisk(
  cfg: RwaConfig,
  only?: string[],
  categories: Record<string, string> = {},
): VariantsBlock {
  const rows = variantsOf(cfg, only).map((variant) => {
    const runs = loadRuns(variantConfig(cfg, variant));
    const records: RunRecord[] = [...runs.values()].flatMap((r) => (r.length ? [r[r.length - 1]] : []));
    return { variant, fontCategory: categories[variant.id], records };
  });
  return buildVariantsBlock(rows.filter((r) => r.records.length > 0));
}

/** Runs one proof pass per variant (iOS simulator or Android device) and returns the grouped block. Always restores the device. */
export async function runMatrix(cfg: RwaConfig, o: MatrixRunOptions = {}): Promise<VariantsBlock> {
  const variants = variantsOf(cfg, o.variants);
  const names = o.screens?.length ? o.screens : cfg.screens.map((s) => s.name);
  const rows: { variant: Variant; fontCategory?: string; records: RunRecord[] }[] = [];
  info(
    `matrix: ${variants.length} variant(s) x ${names.length} screen(s): ${variants.map((v) => v.id).join(', ')}`,
  );

  if (cfg.platform === 'android') {
    const s = await openAndroidSession(cfg);
    const pkgs = [cfg.original.bundleId, cfg.native.bundleId];
    let built = false;
    try {
      for (const v of variants) {
        step(`variant ${v.id}`);
        await applyVariantAndroid(s.adb, v, pkgs);
        const sv = { ...s, cfg: variantConfig(s.cfg, v), seeded: false };
        const records: RunRecord[] = [];
        for (const n of names) {
          records.push(
            await parityAndroid(sv, screenByName(cfg, n), {
              build: o.build !== false && !built,
              refresh: o.refresh,
            }),
          );
          built = true;
        }
        rows.push({ variant: v, records });
      }
    } finally {
      await restoreVariantAndroid(s.adb, pkgs);
      await restoreAndroid(cfg);
    }
    return buildVariantsBlock(rows);
  }

  const s = await openSession(cfg);
  const udid = s.device.udid;
  let lastLocale: string | null = null;
  let built = false;
  try {
    for (const v of variants) {
      step(`variant ${v.id}`);
      if (v.locale !== lastLocale) {
        await runCalls(localeCalls(udid, v));
        await shutdown(udid); // the language is read at boot
        s.device.state = 'Shutdown';
        await boot(s.device);
        lastLocale = v.locale;
      }
      await prepareDevice(udid, v.appearance);
      const display = displayCalls(udid, v);
      await runCalls(display.calls);
      const sv = { ...s, cfg: variantConfig(cfg, v), seeded: false };
      const records: RunRecord[] = [];
      for (const n of names) {
        records.push(
          await parity(sv, screenByName(cfg, n), { build: o.build !== false && !built, refresh: o.refresh }),
        );
        built = true;
      }
      rows.push({ variant: v, fontCategory: display.contentSize, records });
    }
  } finally {
    await restoreDefaults(udid);
    await shutdown(udid);
  }
  return buildVariantsBlock(rows);
}
