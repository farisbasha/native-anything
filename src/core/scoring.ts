import type { ColourChange, DiffSpot, DiffWhere, FrameResult, PixelResult } from './types.js';

/**
 * Match thresholds. Defaults come from the step-0 gate (docs/GATE-NOTES.md): a rule-only port
 * of a simple screen reached 97.3 % ink, a calibrated one 98.9 %. Raw % is never used to pass:
 * a white background inflates it (a naive first port already scores 99.3 % raw).
 */
export interface Thresholds {
  /** Minimum ink match (%) to pass. */
  inkMatch: number;
  /** Max distance (pt) for an element frame on x, y and height. */
  framePt: number;
  /** Largest allowed solid diff cluster (px²). */
  maxClusterPx: number;
  /** Ink match (%) from which a failing screen is shown as "close". */
  closeInkMatch: number;
  /** Share of RN elements that must be found within `framePt` for "close". */
  closeFrameShare: number;
  /**
   * Largest difference (levels, 0-255, on any channel) between the ink colour of a labelled element in the original and in
   * the port (src/modes/app/comparators/colour.ts). Measured floor in docs/trust/text-colour.md.
   */
  textColourDelta: number;
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  inkMatch: 98.5,
  framePt: 2,
  maxClusterPx: 150,
  closeInkMatch: 96.5,
  closeFrameShare: 0.8,
  textColourDelta: 64,
};

export type Status = 'pass' | 'candidate' | 'close' | 'fail';

export interface Verdict {
  status: Status;
  /** One line per failed check, written for the agent: what is off and what to look at. */
  reasons: string[];
}

const quote = (label: string) => `"${label.length > 40 ? `${label.slice(0, 40)}…` : label}"`;

/**
 * The reason for elements of the original that the port's tree lacks, naming them (up to 4) and the port's unmatched
 * labels, which are often the changed text: `1 RN element(s) missing in the native hierarchy: "Title"; the port has "Name"`.
 * Reporting only: the verdict depends on the count, as before.
 */
export function missingReason(frames: Pick<FrameResult, 'missing' | 'rows' | 'extra'>): string {
  const head = `${frames.missing} RN element(s) missing in the native hierarchy`;
  // records may lack rows (older reports, hand-made fixtures): then the line stays as it was
  const missing = (frames.rows ?? [])
    .filter((r) => r.status === 'missing' && typeof r.label === 'string' && r.label !== '')
    .map((r) => r.label);
  if (missing.length === 0) return head;
  const more = (n: number) => (n > 4 ? ` and ${n - 4} more` : '');
  let reason = `${head}: ${missing.slice(0, 4).map(quote).join(', ')}${more(missing.length)}`;
  const extra = (frames.extra ?? []).filter((l) => typeof l === 'string' && l !== '');
  if (extra.length)
    reason += `; the port has ${extra.slice(0, 4).map(quote).join(', ')}${more(extra.length)}`;
  return reason;
}

/**
 * The tail of a pixel reason that names where the counted pixels are: `, mostly in "Today" (71 %)`. Reporting only.
 * An empty list (the check failed, no labelled element holds 10 % of its pixels) says so.
 */
export function whereText(spots: DiffSpot[] | undefined): string {
  if (spots === undefined) return '';
  if (spots.length === 0) return ', no labelled element holds 10 % of it';
  const one = (s: DiffSpot) => {
    const note =
      s.side === 'port' ? ', only in the port' : s.port ? `, the port has ${quote(s.port)} there` : '';
    return `${quote(s.label)} (${s.share} %${note})`;
  };
  return `, mostly in ${spots.map(one).join(', ')}`;
}

/**
 * `where` (optional) names the elements that hold the counted pixels of each failed pixel check; it only adds words to
 * the reason lines. The status never depends on it.
 */
export function judge(
  pixel: PixelResult,
  frames: FrameResult | null,
  t: Thresholds,
  where?: DiffWhere,
  colours?: ColourChange[],
): Verdict {
  const reasons: string[] = [];
  if (pixel.flatsMismatch) {
    const dom = pixel.dominantColors ?? [];
    return {
      status: 'fail',
      reasons: [
        dom.length
          ? `config error: none of the declared flats (${pixel.flats.join(', ')}) is a dominant colour of either capture ` +
            `(${dom.join(', ')}). The flats belong to another appearance or theme, so the ink score would measure nothing. ` +
            'Use the config whose flats match this appearance (for dark: its dark config).'
          : `config error: flats are declared (${pixel.flats.join(', ')}) but no colour covers 10 % or more of either ` +
            'capture, so they exclude nothing and the ink score would measure nothing. Check the screen and the flats ' +
            '(the surface colours of this appearance), or declare no flats.',
      ],
    };
  }
  const inkOk = pixel.inkMatch >= t.inkMatch;
  const clusterOk = pixel.largestClusterPx <= t.maxClusterPx;
  // Records written before the surface check have no value: treated as 0.
  const surfacePx = pixel.surfaceClusterPx ?? 0;
  const surfaceOk = surfacePx <= t.maxClusterPx;
  if (!inkOk) reasons.push(`ink match ${pixel.inkMatch}% < ${t.inkMatch}%${whereText(where?.ink)}`);
  if (!clusterOk) {
    const c = pixel.clusters[0];
    reasons.push(
      `largest diff cluster ${pixel.largestClusterPx} px² > ${t.maxClusterPx} px² at ` +
        `[${c.x},${c.y} ${c.w}x${c.h}] px${whereText(where?.cluster)}`,
    );
  }
  if (!surfaceOk)
    reasons.push(
      `flat surface in the wrong colour: ${surfacePx} px² of background or card fill differ from the original by more than the flat-colour tolerance${whereText(where?.surface)}`,
    );
  let framesOk: boolean | null = null;
  let frameShare = 1;
  if (frames) {
    const ok = frames.rows.filter((r) => r.status === 'ok' || r.status === 'text-box').length;
    frameShare = frames.rnElements === 0 ? 1 : ok / frames.rnElements;
    framesOk = frames.missing === 0 && ok === frames.rnElements;
    if (frames.missing > 0) reasons.push(missingReason(frames));
    const off = frames.rows.filter((r) => r.status === 'off');
    if (off.length > 0) {
      reasons.push(
        `${off.length} element(s) more than ${t.framePt} pt off: ` +
          off
            .slice(0, 4)
            .map((r) => `"${r.label.slice(0, 24)}" d=${r.delta}`)
            .join(', '),
      );
    }
  }

  // elements whose ink colour differs (absent or empty: nothing to report, records judged before the check read the same)
  const colourOk = !colours || colours.length === 0;
  if (!colourOk) {
    const list = colours
      .slice(0, 4)
      .map((c) =>
        c.inkGone
          ? `${quote(c.label)} ${c.original} in the original, not found in the port (background there: moved, changed or gone)`
          : `${quote(c.label)} ${c.original} in the original, ${c.port} in the port`,
      )
      .join('; ');
    reasons.push(
      `ink colour differs in ${colours.length} element(s) by more than ${t.textColourDelta} levels: ${list}${colours.length > 4 ? ` and ${colours.length - 4} more` : ''}`,
    );
  }

  if (inkOk && clusterOk && surfaceOk && colourOk && framesOk === true) return { status: 'pass', reasons };
  if (inkOk && clusterOk && surfaceOk && colourOk && framesOk === null) {
    return {
      status: 'candidate',
      reasons: ['pixels pass; element frames not checked yet (run with --frames)'],
    };
  }
  if (pixel.inkMatch >= t.closeInkMatch && frameShare >= t.closeFrameShare)
    return { status: 'close', reasons };
  return { status: 'fail', reasons };
}
