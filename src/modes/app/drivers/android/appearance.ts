import type { Variant } from '../../matrix/variants.js';
import type { Adb } from './adb.js';

/**
 * Setting appearance, text size and language on an Android device. Pure command builders (unit-tested) plus the runner.
 * Text size is the system `font_scale`; dark mode is `cmd uimode night`; the language is set PER APP with
 * `cmd locale set-app-locales` (Android 13+), so the device language is never changed and both apps get the same one.
 */

export function variantCommands(v: Variant, packages: string[]): string[] {
  const bcp47 = v.locale.replace('_', '-');
  return [
    `cmd uimode night ${v.appearance === 'dark' ? 'yes' : 'no'}`,
    `settings put system font_scale ${v.fontScale}`,
    ...packages.map((p) => `cmd locale set-app-locales ${p} --user 0 --locales ${bcp47}`),
  ];
}

/** Undo: appearance and font scale come from the saved device state (Adb.restore); app locales are cleared here. */
export function restoreCommands(packages: string[]): string[] {
  return packages.map((p) => `cmd locale set-app-locales ${p} --user 0 --locales ""`);
}

export async function applyVariantAndroid(adb: Adb, v: Variant, packages: string[]): Promise<void> {
  for (const c of variantCommands(v, packages)) await adb.sh(c);
}

export async function restoreVariantAndroid(adb: Adb, packages: string[]): Promise<void> {
  for (const c of restoreCommands(packages)) await adb.sh(c);
}
