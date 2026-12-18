/** Result shapes shared by the core (scoring, run records) and the app-mode comparators that produce them. */

/** A rectangle in points (pt). Multiply by the screen scale for pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Cluster {
  /** Bounding box in px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Solid diff pixels in the cluster (px²); edge slivers from sub-point shifts are not counted. */
  pixels: number;
}

export interface PixelResult {
  width: number;
  height: number;
  /** % of all pixels that match (lenient, shown for reference only). */
  rawMatch: number;
  /** % of unmasked pixels that match. */
  maskedMatch: number;
  /** % match over pixels that are not near-white in either image. */
  contentMatch: number;
  /** % match over pixels that are not a flat surface colour in either image (the honest score). */
  inkMatch: number;
  diffPx: number;
  contentPx: number;
  inkPx: number;
  flats: string[];
  /** Largest clusters first (at most 25). */
  clusters: Cluster[];
  largestClusterPx: number;
  /**
   * Largest solid area (px²) of FLAT surface (both captures uniform around the pixel) whose colour
   * differs by more than `flatTolerance` per channel. pixelmatch forgives colour deltas under its
   * threshold, so a whole background in the wrong shade would otherwise pass. 0 on a good port.
   */
  surfaceClusterPx: number;
  /**
   * Set (true) only when declared flats match no dominant colour of either capture: the flats belong to another
   * appearance or theme, so the ink score would measure nothing. The judge fails the screen with a config error.
   * Absent on every other result, so records written before the guard read the same.
   */
  flatsMismatch?: true;
  /** With `flatsMismatch`: the dominant colours (>= `autoFlatMinShare`) of both captures, for the error message. */
  dominantColors?: string[];
}

/**
 * A labelled element that holds part of the diff a failed check counted (reporting only: the reason line names it, the
 * verdict never reads it). `share` = % of that check's counted pixels inside it (each pixel goes to the innermost box).
 */
export interface DiffSpot {
  label: string;
  share: number;
  /** The port's label in the same place, when it differs from the original's. */
  port?: string;
  /** `port`: the box is the port's (no element of the original holds these pixels). */
  side?: 'port';
}

/** A labelled element whose ink colour differs between the captures (src/modes/app/comparators/colour.ts). */
export interface ColourChange {
  label: string;
  /** Core colour of its ink in the original and in the port (#RRGGBB). */
  original: string;
  port: string;
  /** Largest per-channel difference of the two (0-255). */
  delta: number;
  /** The port shows the element's background where the original has ink: the ink is gone or moved, not recoloured. */
  inkGone?: true;
}

/** Per failed pixel check: the elements its counted pixels fall in (empty = none holds 10 % of them). */
export interface DiffWhere {
  ink?: DiffSpot[];
  cluster?: DiffSpot[];
  surface?: DiffSpot[];
}

export interface Element {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** iOS: the label is the empty field's placeholder (`hintText`), not text of its own. */
  placeholder?: true;
}

export type RowStatus = 'ok' | 'text-box' | 'off' | 'missing';

export interface FrameRow {
  label: string;
  status: RowStatus;
  /** Largest of |dx|, |dy|, |dw|, |dh| in pt (null when missing). */
  delta: number | null;
  rn: Element;
  native: Element | null;
}

export interface FrameResult {
  rnElements: number;
  nativeElements: number;
  matched: number;
  missing: number;
  withinPt: number;
  textBox: number;
  worstDeltaPt: number;
  rows: FrameRow[];
  extra: string[];
}
