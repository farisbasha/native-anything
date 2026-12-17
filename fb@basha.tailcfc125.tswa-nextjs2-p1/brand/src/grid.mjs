// The 12-column grid of every poster. Base canvas 1280 x 640: margin 64, 12 columns of 74, gutter 24, baseline 8.
// Other sizes: u = width / 1280 scales type and frames, margins and columns are recomputed, spare height goes above
// and below the content block equally.
export const BASE = { w: 1280, h: 640, margin: 64, col: 74, gutter: 24 };

/** Left edge of column i (1..12) on the base canvas. */
export const col = (i) => BASE.margin + (i - 1) * (BASE.col + BASE.gutter);
/** Width of n columns on the base canvas. */
export const span = (n) => (BASE.col + BASE.gutter) * n - BASE.gutter;

/** A layout for any canvas: { w, h, u, ox, oy, margin, col, span, x(v), y(v) } where x()/y() map base px to canvas px. */
export function layout({ w = 1280, h = 640 } = {}) {
  const u = w / BASE.w;
  const oy = Math.max(0, (h - BASE.h * u) / 2);
  return {
    w,
    h,
    u,
    ox: 0,
    oy,
    margin: BASE.margin * u,
    col: (i) => col(i) * u,
    span: (n) => span(n) * u,
    x: (v) => v * u,
    y: (v) => oy + v * u,
  };
}
