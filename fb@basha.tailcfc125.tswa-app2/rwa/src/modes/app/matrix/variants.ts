/**
 * Appearance matrix: the same states captured under different appearance, text size and language, so a port that only
 * works in light mode, at the default font size and in English does not pass. This file is pure (no device): it expands a
 * matrix config into variants and names them. Device commands are in drivers/ios/appearance.ts and
 * drivers/android/appearance.ts; the run loop is in run.ts. Docs: docs/appearance-matrix.md.
 */

import type { MatrixConfig } from '../../../core/config.js';

export type { MatrixConfig };
export type Appearance = 'light' | 'dark';

export interface Variant {
  /** Folder- and report-safe id, e.g. `dark-f1.3-ar`. */
  id: string;
  appearance: Appearance;
  /** Text size multiplier (1.0 = default). iOS maps it to the nearest Dynamic Type category, Android sets `font_scale`. */
  fontScale: number;
  /** BCP-47 language, `en`, `ar`, `de`, `pt-BR`... */
  locale: string;
  /** Right-to-left locale: the layout mirrors. */
  rtl: boolean;
}

const RTL = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb']);
export const isRtl = (locale: string) => RTL.has(locale.toLowerCase().split(/[-_]/)[0]);

/** The default matrix: base (light, 1.0, en) plus dark, 1.3, 2.0 and Arabic one at a time. */
export const DEFAULT_MATRIX: MatrixConfig = {
  appearance: ['light', 'dark'],
  fontScale: [1, 1.3, 2],
  locale: ['en', 'ar'],
  strategy: 'one-axis',
};

export function variantId(v: Pick<Variant, 'appearance' | 'fontScale' | 'locale'>): string {
  return `${v.appearance}-f${v.fontScale}-${v.locale.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

function make(appearance: Appearance, fontScale: number, locale: string): Variant {
  if (!(fontScale > 0 && fontScale <= 4)) throw new Error(`fontScale ${fontScale} must be between 0 and 4`);
  if (!/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,4})?$/.test(locale))
    throw new Error(`locale "${locale}" is not a language tag like en or pt-BR`);
  const v = { appearance, fontScale, locale };
  return { id: variantId(v), ...v, rtl: isRtl(locale) };
}

/** Expands a matrix config into variants; the first is always the base. `baseAppearance` is the config's own appearance. */
export function expandMatrix(
  m: MatrixConfig = DEFAULT_MATRIX,
  baseAppearance: Appearance = 'light',
): Variant[] {
  const max = m.maxVariants ?? 12;
  let out: Variant[];
  if (m.variants?.length) {
    out = m.variants.map((v) => make(v.appearance ?? baseAppearance, v.fontScale ?? 1, v.locale ?? 'en'));
  } else {
    const ap = m.appearance?.length ? m.appearance : [baseAppearance];
    const fs = m.fontScale?.length ? m.fontScale : [1];
    const lo = m.locale?.length ? m.locale : ['en'];
    for (const a of ap)
      if (a !== 'light' && a !== 'dark') throw new Error(`appearance "${a}" must be light or dark`);
    if (m.strategy === 'cross') {
      out = ap.flatMap((a) => fs.flatMap((f) => lo.map((l) => make(a, f, l))));
    } else {
      out = [make(ap[0], fs[0], lo[0])];
      for (const a of ap.slice(1)) out.push(make(a, fs[0], lo[0]));
      for (const f of fs.slice(1)) out.push(make(ap[0], f, lo[0]));
      for (const l of lo.slice(1)) out.push(make(ap[0], fs[0], l));
    }
  }
  const seen = new Set<string>();
  out = out.filter((v) => {
    if (seen.has(v.id)) return false;
    seen.add(v.id);
    return true;
  });
  if (out.length > max)
    throw new Error(
      `the matrix expands to ${out.length} variants (limit ${max}); use strategy "one-axis", list "variants", or raise "maxVariants"`,
    );
  return out;
}

/** True for the variant that equals a plain parity run (light, default size, English). */
export const isBase = (v: Variant) =>
  v.appearance === 'light' && v.fontScale === 1 && v.locale.toLowerCase().startsWith('en');
