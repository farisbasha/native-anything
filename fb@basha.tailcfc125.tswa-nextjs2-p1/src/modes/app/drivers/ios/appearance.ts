import { run } from '../../../../core/util/exec.js';
import type { Variant } from '../../matrix/variants.js';

/**
 * Setting appearance, text size and language on an iOS simulator. The argv builders are pure (unit-tested); `runCalls` and
 * `restoreDefaults` run them. Appearance and text size apply live; the language is a global default that only takes
 * effect after the simulator restarts (the matrix runner restarts it when the language changes).
 */

/** Dynamic Type categories as `simctl ui content_size` names them, with their body-text size ratio against `large` (17 pt). */
export const CONTENT_SIZES: { name: string; ratio: number }[] = [
  { name: 'extra-small', ratio: 0.82 },
  { name: 'small', ratio: 0.88 },
  { name: 'medium', ratio: 0.94 },
  { name: 'large', ratio: 1 },
  { name: 'extra-large', ratio: 1.12 },
  { name: 'extra-extra-large', ratio: 1.24 },
  { name: 'extra-extra-extra-large', ratio: 1.35 },
  { name: 'accessibility-medium', ratio: 1.65 },
  { name: 'accessibility-large', ratio: 1.94 },
  { name: 'accessibility-extra-large', ratio: 2.35 },
  { name: 'accessibility-extra-extra-large', ratio: 2.76 },
  { name: 'accessibility-extra-extra-extra-large', ratio: 3.18 },
];

/** The Dynamic Type category nearest to a text-size multiplier (recorded in the report, so "1.3" is never ambiguous). */
export function contentSizeFor(fontScale: number): string {
  let best = CONTENT_SIZES[3];
  for (const c of CONTENT_SIZES)
    if (Math.abs(c.ratio - fontScale) < Math.abs(best.ratio - fontScale)) best = c;
  return best.name;
}

/** `ar` -> `ar_SA`, `pt-BR` -> `pt_BR`, `en` -> `en_US`. */
export function appleLocale(locale: string): string {
  const [lang, region] = locale.split(/[-_]/);
  const defaults: Record<string, string> = {
    en: 'US',
    ar: 'SA',
    he: 'IL',
    fa: 'IR',
    ur: 'PK',
    de: 'DE',
    fr: 'FR',
    es: 'ES',
    ja: 'JP',
    zh: 'CN',
  };
  return `${lang.toLowerCase()}_${(region ?? defaults[lang.toLowerCase()] ?? lang).toUpperCase()}`;
}

export interface SimctlCall {
  args: string[];
  /** A failure of this call is not an error (for example deleting a default that was never set). */
  optional?: boolean;
}

/** Language and region: a global default of the simulator that only takes effect after it restarts. */
export function localeCalls(udid: string, v: Variant): SimctlCall[] {
  const lang = v.locale.split(/[-_]/)[0].toLowerCase();
  return [
    { args: ['spawn', udid, 'defaults', 'write', '-g', 'AppleLanguages', '-array', lang] },
    { args: ['spawn', udid, 'defaults', 'write', '-g', 'AppleLocale', appleLocale(v.locale)] },
  ];
}

/** Appearance and text size: live, no restart. The category used is returned so the report can name it. */
export function displayCalls(udid: string, v: Variant): { calls: SimctlCall[]; contentSize: string } {
  const contentSize = contentSizeFor(v.fontScale);
  return {
    calls: [
      { args: ['ui', udid, 'appearance', v.appearance] },
      { args: ['ui', udid, 'content_size', contentSize] },
    ],
    contentSize,
  };
}

/** The calls that undo a variant: default text size, no forced language, light appearance. */
export function restoreCalls(udid: string): SimctlCall[] {
  return [
    { args: ['ui', udid, 'content_size', 'large'] },
    { args: ['ui', udid, 'appearance', 'light'] },
    { args: ['spawn', udid, 'defaults', 'delete', '-g', 'AppleLanguages'], optional: true },
    { args: ['spawn', udid, 'defaults', 'delete', '-g', 'AppleLocale'], optional: true },
  ];
}

export async function runCalls(calls: SimctlCall[]): Promise<void> {
  for (const c of calls) {
    const r = await run('xcrun', ['simctl', ...c.args], { timeoutMs: 60_000 });
    if (r.code !== 0 && !c.optional)
      throw new Error(`simctl ${c.args.join(' ')} failed (${r.code}): ${(r.stderr || r.stdout).trim()}`);
  }
}

export const restoreDefaults = (udid: string) => runCalls(restoreCalls(udid));
