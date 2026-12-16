import type { RunRecord } from '../../../core/records.js';
import type { Variant } from './variants.js';

/** Optional `variants` block of a parity report (v0-compatible): the same screens grouped by variant. */
export const VARIANTS_BLOCK_SCHEMA = 'rewrite-anything/variants@0';

export interface VariantResult {
  id: string;
  appearance: Variant['appearance'];
  fontScale: number;
  /** iOS Dynamic Type category actually set for this scale (absent on Android, which sets `font_scale` directly). */
  fontCategory?: string;
  locale: string;
  rtl: boolean;
  results: { id: string; status: string; inkMatch: number; largestClusterPx: number; reasons: string[] }[];
  summary: {
    total: number;
    pass: number;
    candidate: number;
    close: number;
    fail: number;
    verdict: 'pass' | 'fail';
  };
}

export interface VariantsBlock {
  schema: typeof VARIANTS_BLOCK_SCHEMA;
  axes: { appearance: string[]; fontScale: number[]; locale: string[] };
  variants: VariantResult[];
  summary: {
    variants: number;
    /** Variants where every screen passed. */
    variantsPass: number;
    /** Screen x variant cells, and how many passed. */
    cells: number;
    cellsPass: number;
    verdict: 'pass' | 'fail';
  };
  /** What this block covers and what it does not. */
  boundary: { covers: string[]; excludes: string[] };
}

const uniq = <T>(a: T[]) => [...new Set(a)];

export function buildVariantsBlock(
  rows: { variant: Variant; fontCategory?: string; records: RunRecord[] }[],
): VariantsBlock {
  const variants = rows.map(({ variant: v, fontCategory, records }): VariantResult => {
    const count = (st: string) => records.filter((r) => r.status === st).length;
    return {
      id: v.id,
      appearance: v.appearance,
      fontScale: v.fontScale,
      ...(fontCategory ? { fontCategory } : {}),
      locale: v.locale,
      rtl: v.rtl,
      results: records.map((r) => ({
        id: r.screen,
        status: r.status,
        inkMatch: r.pixel.inkMatch,
        largestClusterPx: r.pixel.largestClusterPx,
        reasons: r.reasons,
      })),
      summary: {
        total: records.length,
        pass: count('pass'),
        candidate: count('candidate'),
        close: count('close'),
        fail: count('fail'),
        verdict: records.length > 0 && count('pass') === records.length ? 'pass' : 'fail',
      },
    };
  });
  const cells = variants.reduce((n, v) => n + v.summary.total, 0);
  const cellsPass = variants.reduce((n, v) => n + v.summary.pass, 0);
  return {
    schema: VARIANTS_BLOCK_SCHEMA,
    axes: {
      appearance: uniq(variants.map((v) => v.appearance)),
      fontScale: uniq(variants.map((v) => v.fontScale)),
      locale: uniq(variants.map((v) => v.locale)),
    },
    variants,
    summary: {
      variants: variants.length,
      variantsPass: variants.filter((v) => v.summary.verdict === 'pass').length,
      cells,
      cellsPass,
      verdict: cells > 0 && cellsPass === cells ? 'pass' : 'fail',
    },
    boundary: {
      covers: [
        'The same first-viewport screens captured under each listed appearance, text size and language, original and port set up identically',
      ],
      excludes: [
        'Combinations not listed (the default matrix varies one axis at a time, not every combination)',
        'Scrolling content, animations and behaviour (see rwa flows)',
        'Text size beyond what the platform offers (iOS uses the nearest Dynamic Type category, Android the font_scale value)',
      ],
    },
  };
}

export function formatVariants(b: VariantsBlock): string {
  const lines: string[] = [];
  for (const v of b.variants) {
    lines.push(
      `${v.summary.verdict === 'pass' ? 'PASS' : 'FAIL'} ${v.id}  ${v.appearance}, text x${v.fontScale}${v.fontCategory ? ` (${v.fontCategory})` : ''}, ${v.locale}${v.rtl ? ' (right-to-left)' : ''}: ${v.summary.pass}/${v.summary.total} screens`,
    );
    for (const r of v.results.filter((x) => x.status !== 'pass'))
      lines.push(`  ${r.status.padEnd(9)} ${r.id}  ink ${r.inkMatch}%  ${r.reasons[0] ?? ''}`);
  }
  lines.push(
    '',
    `matrix: ${b.summary.variantsPass}/${b.summary.variants} variants pass, ${b.summary.cellsPass}/${b.summary.cells} screen x variant cells`,
  );
  return lines.join('\n');
}
