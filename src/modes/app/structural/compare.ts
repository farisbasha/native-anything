import { LOOK_LIMITS, lookFindings, looksComparable, runFindings, type SurfaceContext } from './look.js';
import { roleModel } from './roles.js';
import type { ElementTree, ItemRole, Rect, TextSpan, TreeItem } from './types.js';

/**
 * Structural comparator. Pixels never match across web and native (different text engines,
 * anti-aliasing, system chrome), so this compares what a user sees as a structure: which texts
 * and controls exist, in what order, roughly where and how big, and in which colours.
 *
 * Reference = the original (web). Candidate = the port. Every tolerance is a number in `Tolerances`
 * and is either a documented platform floor or derived from a noise run (same app captured twice).
 */

export interface Tolerances {
  /** Max distance (dp) between matched item centres. */
  position: number;
  /** Relative size tolerance for text items (|dw|/w and |dh|/h). */
  textSize: number;
  /** Relative size tolerance for controls and boxes. */
  boxSize: number;
  /** Absolute slack (dp) added to every size check, so tiny items are not judged in %. */
  sizeSlack: number;
  /** Max CIE76 colour distance for text colour and box background. */
  color: number;
  /** Relative tolerance for the text height ratio (type scale), on top of `textSize`. */
  typeScale: number;
}

/** Platform floor for web vs native on the same phone-sized viewport. See docs/web-to-expo.md. */
export const DEFAULT_TOLERANCES: Tolerances = {
  position: 8,
  textSize: 0.15,
  boxSize: 0.1,
  sizeSlack: 4,
  color: 14,
  typeScale: 0.12,
};

/**
 * Two web trees captured by the same browser at the same viewport: the same engine lays out the same text, so there is no
 * platform difference to allow for. The original compared with itself, and each verified port with its original, differ by 0
 * in every one of these measures (Vue to React: 22 states, Angular to React: 20, at two viewports), so the floor is the smallest difference a person can see: one CSS pixel of
 * position, 2 % of size, a colour distance just above the just-noticeable 2.3. `deriveTolerances` still only widens it with
 * the measured noise of the original. Never used when either side is not the web driver (a native tree needs `DEFAULT_TOLERANCES`).
 */
export const SAME_BROWSER_TOLERANCES: Tolerances = {
  position: 1,
  textSize: 0.02,
  boxSize: 0.02,
  sizeSlack: 1,
  color: 3,
  typeScale: 0.02,
};

/** Both trees come from the web driver (one browser on both sides). */
export const sameBrowser = (a: ElementTree, b: ElementTree): boolean =>
  a.source === 'web' && b.source === 'web';

/** The tolerance floor for a pair of trees: the platform floor, or the same-browser floor when both are web trees. */
export const toleranceFloor = (a: ElementTree, b: ElementTree): Tolerances =>
  sameBrowser(a, b) ? SAME_BROWSER_TOLERANCES : DEFAULT_TOLERANCES;

export type FindingKind =
  /** Nothing was judged: one side has no capture of the state (web-cli.ts). */
  | 'not-captured'
  | 'missing'
  | 'extra'
  | 'text'
  | 'role'
  | 'order'
  | 'relation'
  | 'position'
  | 'size'
  | 'type-scale'
  | 'span'
  | 'color'
  | 'background'
  | 'state'
  | 'style'
  | 'count';

export interface Finding {
  kind: FindingKind;
  severity: 'error' | 'warn';
  message: string;
  hint: string;
  ref?: ItemRef;
  cand?: ItemRef;
  /** Measured value and the tolerance it was judged against. */
  value?: number;
  tolerance?: number;
}

/** Information that is not a finding: a check ran at lower precision than the original could support. */
export interface CompareNote {
  kind: 'role-precision';
  severity: 'info';
  message: string;
  /** How many matched pairs the note covers. */
  count: number;
  /** The role pairs seen (`link/button`), original first. */
  roles: string[];
}

export interface ItemRef {
  id: string;
  role: ItemRole;
  label: string;
  rect: Rect;
}

export interface CompareOptions {
  tolerances?: Partial<Tolerances>;
  /** Texts (exact or /regex/) to ignore on either side, e.g. a dev banner. */
  ignoreText?: string[];
  /** Skip colour checks (trees without pixel-sampled or CSS colours). */
  skipColors?: boolean;
  /**
   * How text frames are measured (`textBoxMode` in sample.ts). `lines`: the text's `textRect` (line boxes) is the frame.
   * `ink`: the screenshot ink the caller put in `item.ink`. Default: `lines` when both trees declare `capabilities.textBox: 'lines'`.
   */
  textBox?: 'lines' | 'ink';
}

export interface Pair {
  ref: Norm;
  cand: Norm;
  /** `exact` = same key; `fuzzy` = same role, similar text. */
  how: 'exact' | 'fuzzy';
  dx: number;
  dy: number;
  /** Relative size deltas (cand/ref - 1). */
  dw: number;
  dh: number;
  colorDelta?: number;
  bgDelta?: number;
}

export interface CompareResult {
  verdict: 'pass' | 'fail';
  /** Share of reference items (texts, controls, images, boxes) found in the candidate, 0..1. */
  coverage: number;
  counts: { ref: number; cand: number; matched: number; missing: number; extra: number };
  worst: { position: number; textSize: number; boxSize: number; color: number; typeScale: number };
  tolerances: Tolerances;
  pairs: Pair[];
  findings: Finding[];
  /** Info-level notes (precision limits of a platform tree); never change the verdict. */
  notes: CompareNote[];
}

export interface Norm {
  item: TreeItem;
  /** Index in reading order after filtering. */
  index: number;
  kind: 'text' | 'control' | 'image' | 'box';
  key: string;
  label: string;
  /** Layout rect in content coordinates (system chrome subtracted). */
  rect: Rect;
  /** Ink box (text), same coordinates. Geometry checks use it when present. */
  ink?: Rect;
  /**
   * Where the item is for reading order and row/column relations: the text's line box when both trees measure line boxes,
   * else the layout rect. A `<label>` that wraps an input has the input inside its element box; its line box does not.
   */
  at?: Rect;
  /** The items joined into this text, in order (`coalesce`); absent when it is one item. */
  parts?: TreeItem[];
  /** Controls, when the declared look is compared: the texts drawn on the control. */
  inner?: Norm[];
}

const ZERO_WIDTH = /\u200b|\u200c|\u200d|\u2060|\ufeff|\ufe0e|\ufe0f/g;
export const normText = (s: string): string =>
  s.normalize('NFKC').replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim();

/** React Native joins the texts of a pressable's children with ", " in its accessibility label; the web joins with a space. */
const normName = (s: string): string => normText(s.replace(/,\s+/g, ' '));

function matchesIgnore(text: string, ignore: string[]): boolean {
  return ignore.some((p) => {
    const m = /^\/(.*)\/([a-z]*)$/.exec(p);
    return m ? new RegExp(m[1], m[2]).test(text) : p === text;
  });
}

const CONTROL_ROLES: ItemRole[] = ['button', 'link', 'textbox', 'checkbox', 'switch'];

/** Same visual row: vertical centres within half of the smaller height. */
const sameRow = (a: Rect, b: Rect) => Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) <= Math.min(a.h, b.h) / 2;

/** Reading order: top to bottom by row, left to right inside a row. `byFrame` orders by `at` (text line boxes) where an item has one. */
function readingOrder<T extends { rect: Rect; at?: Rect }>(items: T[], byFrame = false): T[] {
  const box = (p: T): Rect => (byFrame ? (p.at ?? p.rect) : p.rect);
  const sorted = [...items].sort((p, q) => box(p).y + box(p).h / 2 - (box(q).y + box(q).h / 2));
  const rows: T[][] = [];
  for (const it of sorted) {
    const row = rows.find((r) => sameRow(box(r[0]), box(it)));
    if (row) row.push(it);
    else rows.push([it]);
  }
  rows.sort((r1, r2) => box(r1[0]).y + box(r1[0]).h / 2 - (box(r2[0]).y + box(r2[0]).h / 2));
  return rows.flatMap((r) => r.sort((p, q) => box(p).x - box(q).x));
}

const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

const compact = (s: string) => s.replace(/\s+/g, '');

/**
 * Web splits one visual string into many inline elements (ruby columns, one span per digit);
 * native draws it as one Text. Both sides are therefore reduced to visual runs: texts on the same
 * row that touch (gap up to one line height) become one run. Texts that sit inside a control and
 * are part of its name belong to the control and are not compared separately.
 */
function coalesce(texts: Norm[], controls: Norm[]): Norm[] {
  const owned = (t: Norm) =>
    controls.some((c) => {
      // A text field has no text inside it: a <label> that wraps an input has the input inside its element box, but its text
      // sits above the input and is compared as a text of its own on both sides.
      if (c.item.role === 'textbox') return false;
      const cx = t.rect.x + t.rect.w / 2;
      const cy = t.rect.y + t.rect.h / 2;
      const inside =
        cx >= c.rect.x && cx <= c.rect.x + c.rect.w && cy >= c.rect.y && cy <= c.rect.y + c.rect.h;
      // The control's name is normalised by `normName` (React Native joins child labels with ", "), so the text is
      // compared the same way: a text with a comma ("Components, JSX and props") is still part of its link's name.
      return (
        inside && (compact(c.label).includes(compact(normName(t.label))) || compact(t.label).length === 0)
      );
    });
  const free = texts.filter((t) => !owned(t));
  // Whether two texts touch is measured on what both sides measure the same way: the text's own frame, never an element box
  // that holds padding on one side only (a web badge's box is its padded pill, a port's Text is the line; seventh sample).
  // Line boxes (`at`) give the row and the line height. The gap is measured on the text frame (`ink`: the line boxes in
  // lines mode, the drawn ink otherwise), which a run keeps as the union of its parts. Ink height follows the glyphs ("+" is
  // lower than "12"), so without line boxes the row and the line height stay on the element box.
  const row = (n: Norm): Rect => n.at ?? n.rect;
  const drawn = (n: Norm): Rect => n.ink ?? n.rect;
  const runs: Norm[] = [];
  for (const t of readingOrder(free, true)) {
    const last = runs[runs.length - 1];
    const plain = (n: Norm) => n.item.role === 'text';
    if (last && plain(last) && plain(t) && sameRow(row(last), row(t))) {
      const a = drawn(last);
      const b = drawn(t);
      const gap = b.x - (a.x + a.w);
      const lineH = Math.max(row(last).h, row(t).h);
      if (gap >= -3 && gap <= lineH) {
        const text = `${last.label}${gap > lineH * 0.3 ? ' ' : ''}${t.label}`;
        runs[runs.length - 1] = {
          ...last,
          label: text,
          key: compact(text),
          rect: union(last.rect, t.rect),
          ink: last.ink && t.ink ? union(last.ink, t.ink) : (last.ink ?? t.ink),
          parts: [...(last.parts ?? [last.item]), ...(t.parts ?? [t.item])],
        };
        continue;
      }
    }
    runs.push(t);
  }
  return runs;
}

/**
 * Gives every control the texts drawn on it (`inner`) and returns the texts that are on none. A text belongs to a control because
 * it is inside it in the tree, whatever the control's accessible name is: the "✕" of a button named "Delete" is drawn too.
 */
function ownTexts(texts: Norm[], controls: Norm[], contentTop: number): Norm[] {
  const held = new Map<Norm, Norm[]>();
  const free: Norm[] = [];
  for (const t of texts) {
    if (!t.item.look?.inControl) {
      free.push(t);
      continue;
    }
    if (t.item.look.inRun) continue; // already in the text of its control
    const cx = t.rect.x + t.rect.w / 2;
    const cy = t.rect.y + t.rect.h / 2;
    const around = controls
      .filter((c) => c.item.role !== 'textbox')
      .filter(({ rect: r }) => cx >= r.x - 1 && cx <= r.x + r.w + 1 && cy >= r.y - 1 && cy <= r.y + r.h + 1)
      .sort((a, b) => a.rect.w * a.rect.h - b.rect.w * b.rect.h)[0];
    if (around) held.set(around, [...(held.get(around) ?? []), t]);
    else free.push(t);
  }
  for (const c of controls) {
    const inner = held.get(c) ?? [];
    const l = c.item.look;
    const own = normText((l?.runs ?? []).map((x) => x.text).join(''));
    if (c.item.role !== 'textbox' && own) {
      const item: TreeItem = { ...c.item, role: 'text', name: '', text: own, interactive: false };
      const box = l?.textRect ? { ...l.textRect, y: l.textRect.y - contentTop } : undefined;
      inner.push({
        item,
        index: 0,
        kind: 'text',
        key: compact(own),
        label: own,
        rect: box ?? c.rect,
        ink: box,
      });
    }
    c.inner = coalesce(inner, []);
  }
  return free;
}

/** Filters to what is visible in the content area and classifies every item. */
export function normalise(
  tree: ElementTree,
  ignoreText: string[] = [],
  limitY?: number,
  foldSpans = false,
  useLines = false,
  look = false,
): Norm[] {
  const { viewport } = tree;
  const texts: Norm[] = [];
  const controls: Norm[] = [];
  const others: Norm[] = [];
  const limit = limitY ?? tree.contentBottom - tree.contentTop;
  const area = viewport.w * limit;
  for (const item of tree.items) {
    // Inline elements that a parent text already carries as spans are not separate texts when both sides have spans.
    if (foldSpans && item.spanOf) continue;
    // A web inline run (siblings in one inline formatting context) is one text only against a source that has spans.
    if (!foldSpans && item.inlineRun) continue;
    // Screen-reader-only content is not visible text: it is checked against accessibility labels (`labelFindings`).
    if (item.visuallyHidden) continue;
    const r = item.rect;
    if (r.w <= 0 || r.h <= 0) continue;
    const cy = r.y + r.h / 2;
    const cx = r.x + r.w / 2;
    if (cy < tree.contentTop || cx < 0 || cx >= viewport.w) continue;
    // Items that reach past the shared visible height are clipped differently on each side: skip them.
    // A text is clipped by where its text is (line boxes), not by its element: a <label> that wraps an input reaches past the bottom
    // while its own line is fully visible.
    const seen = useLines && item.textRect && !item.interactive ? item.textRect : r;
    if (cy - tree.contentTop >= limit || seen.y - tree.contentTop + seen.h >= limit - 1) continue;
    const text = normText(
      foldSpans && item.spans?.length ? item.spans.map((x) => x.text).join('') : item.text,
    );
    const name = normName(item.name);
    if ((text && matchesIgnore(text, ignoreText)) || (name && matchesIgnore(name, ignoreText))) continue;
    const rect = { x: r.x, y: r.y - tree.contentTop, w: r.w, h: r.h };
    const box = useLines ? item.textRect : item.ink;
    const ink = box ? { ...box, y: box.y - tree.contentTop } : undefined;
    const mk = (kind: Norm['kind'], key: string, label: string): Norm => ({
      item,
      index: 0,
      kind,
      key,
      label,
      rect,
      ink,
      at: kind === 'text' && useLines && ink ? ink : undefined,
    });
    if (item.interactive && CONTROL_ROLES.includes(item.role)) {
      // A field is known by its accessible name only; its value is compared as the value (`fieldFindings`). Keying an unnamed
      // field by its value made an unlabelled select `extra` in the port and `missing` in the original (eleventh sample).
      // A name that is only the field's own value (recordings made before field names followed the accessibility tree) is no name.
      // Not for uiautomator: it lists an empty field's hint as its text, so there a name equal to the text is the placeholder.
      const valueOnly = name !== '' && name === text && tree.source !== 'android-uiautomator';
      const label = item.role === 'textbox' ? (valueOnly ? '' : name) : name || text;
      // an unnamed field is paired with an unnamed field, never with an unnamed link or button
      const key = item.role === 'textbox' && !label ? '\u0000field' : compact(label);
      controls.push(mk('control', key, label));
    } else if (text) {
      texts.push(mk('text', compact(text), text));
    } else if (item.role === 'image') {
      others.push(mk('image', 'image', name || 'image'));
    } else if (item.role === 'container') {
      if (r.w * r.h >= area * 0.95) continue; // page background
      others.push(mk('box', 'box', 'box'));
    }
  }
  const free = look ? ownTexts(texts, controls, tree.contentTop) : texts;
  const out = [...readingOrder(coalesce(free, controls), useLines), ...readingOrder(controls), ...others];
  out.forEach((n, i) => {
    n.index = i;
  });
  return out;
}

/** Can this tree tell nested text spans apart? Absent = yes (the web driver); uiautomator never can. */
const spansCapable = (t: ElementTree): boolean =>
  t.capabilities?.spans !== undefined ? t.capabilities.spans : t.source !== 'android-uiautomator';

const WEIGHT_BOLD = 600;
interface CharStyle {
  bold: boolean;
  italic: boolean;
  link: boolean;
  fg?: string;
}

/** Per-character style of a text item, over its text without whitespace. */
function charStyles(n: Norm): { chars: string[]; styles: CharStyle[]; distinct: number } {
  const item = n.item;
  const spans: TextSpan[] = item.spans?.length
    ? item.spans
    : [{ text: item.text, fontWeight: item.style?.fontWeight }];
  const chars: string[] = [];
  const styles: CharStyle[] = [];
  const keys = new Set<string>();
  for (const sp of spans) {
    const st: CharStyle = {
      bold: (sp.fontWeight ?? 400) >= WEIGHT_BOLD,
      italic: !!sp.italic,
      link: !!sp.link,
      fg: sp.fg,
    };
    const t = compact(normText(sp.text));
    for (const ch of t) {
      chars.push(ch);
      styles.push(st);
    }
    if (t) keys.add(`${st.bold}${st.italic}${st.link}${st.fg ?? ''}`);
  }
  return { chars, styles, distinct: keys.size };
}

const describe = (s: CharStyle) =>
  [s.bold ? 'bold' : 'regular', s.italic ? 'italic' : '', s.link ? 'link' : ''].filter(Boolean).join(' ');

/** Compares the styled runs of two matched texts (both trees can express spans). One finding per differing run. */
function spanFindings(r: Norm, c: Norm, tol: Tolerances): Finding[] {
  const a = charStyles(r);
  const b = charStyles(c);
  if (a.chars.join('') !== b.chars.join('') || a.chars.length === 0) return []; // different text: already a `text` finding
  const colours = a.distinct > 1 || b.distinct > 1;
  const out: Finding[] = [];
  let i = 0;
  while (i < a.chars.length && out.length < 4) {
    const diff = (k: number) => {
      const x = a.styles[k];
      const y = b.styles[k];
      if (x.bold !== y.bold || x.italic !== y.italic || x.link !== y.link) return 'style';
      if (colours && x.fg && y.fg && deltaE(x.fg, y.fg) > tol.color) return 'color';
      return '';
    };
    const kind = diff(i);
    if (!kind) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < a.chars.length && diff(j) === kind) j++;
    const part = a.chars.slice(i, j).join('');
    const x = a.styles[i];
    const y = b.styles[i];
    const what =
      kind === 'color'
        ? `colour ${y.fg} in the port, ${x.fg} in the original`
        : `${describe(y)} in the port, ${describe(x)} in the original`;
    out.push({
      kind: 'span',
      severity: 'error',
      message: `${q(part)} inside ${q(r.label)} is ${what}`,
      hint:
        kind === 'color'
          ? `Give that nested <Text> color: '${x.fg}'.`
          : x.link !== y.link
            ? x.link
              ? `Make that part a nested <Text accessibilityRole="link"> (the original is a link).`
              : `That part is not a link in the original: drop the link role.`
            : `Wrap exactly that part in a nested <Text> with ${x.bold ? "fontWeight: '700'" : "fontWeight: '400'"}${x.italic ? " and fontStyle: 'italic'" : ''} (the original draws it ${describe(x)}).`,
      ref: refOf(r),
      cand: refOf(c),
    });
    i = j;
  }
  return out;
}

const refOf = (n: Norm): ItemRef => ({ id: n.item.id, role: n.item.role, label: n.label, rect: n.rect });

function lcs(a: Norm[], b: Norm[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i].key === b[j].key ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i].key === b[j].key) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

const dist = (a: Norm, b: Norm) =>
  Math.hypot(
    a.rect.x + a.rect.w / 2 - b.rect.x - b.rect.w / 2,
    a.rect.y + a.rect.h / 2 - b.rect.y - b.rect.h / 2,
  );

/** Levenshtein similarity 0..1. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}

interface Matching {
  pairs: Array<{ ref: Norm; cand: Norm; how: 'exact' | 'fuzzy'; inOrder: boolean }>;
  missing: Norm[];
  extra: Norm[];
}

/**
 * Per kind: longest in-order alignment on keys first (so repeated labels line up by order),
 * then out-of-order exact matches (flagged), then fuzzy text (same words, small edits). Boxes and
 * images have no text key, so they are paired by nearest centre.
 */
function match(ref: Norm[], cand: Norm[]): Matching {
  const result: Matching = { pairs: [], missing: [], extra: [] };
  for (const kind of ['text', 'control', 'image', 'box'] as const) {
    const R = ref.filter((n) => n.kind === kind);
    const C = cand.filter((n) => n.kind === kind);
    const usedR = new Set<number>();
    const usedC = new Set<number>();
    if (kind === 'box' || kind === 'image') {
      // nearest centre, greedy by distance
      const all: Array<[number, number, number]> = [];
      for (let i = 0; i < R.length; i++)
        for (let j = 0; j < C.length; j++) all.push([dist(R[i], C[j]), i, j]);
      all.sort((x, y) => x[0] - y[0]);
      for (const [, i, j] of all) {
        if (usedR.has(i) || usedC.has(j)) continue;
        usedR.add(i);
        usedC.add(j);
        result.pairs.push({ ref: R[i], cand: C[j], how: 'exact', inOrder: true });
      }
    } else {
      for (const [i, j] of lcs(R, C)) {
        usedR.add(i);
        usedC.add(j);
        result.pairs.push({ ref: R[i], cand: C[j], how: 'exact', inOrder: true });
      }
      // same key somewhere else = out of order
      R.forEach((r, i) => {
        if (usedR.has(i)) return;
        let best = -1;
        C.forEach((c, j) => {
          if (usedC.has(j) || c.key !== r.key) return;
          if (best < 0 || dist(r, c) < dist(r, C[best])) best = j;
        });
        if (best >= 0) {
          usedR.add(i);
          usedC.add(best);
          result.pairs.push({ ref: r, cand: C[best], how: 'exact', inOrder: false });
        }
      });
      // fuzzy: same kind and role family, similar text
      const rest = R.map((r, i) => [r, i] as const).filter(([, i]) => !usedR.has(i));
      for (const [r, i] of rest) {
        let best = -1;
        let bestSim = 0;
        C.forEach((c, j) => {
          if (usedC.has(j)) return;
          const s = similarity(r.key, c.key);
          if (s > bestSim) {
            bestSim = s;
            best = j;
          }
        });
        if (best >= 0 && bestSim >= 0.6) {
          usedR.add(i);
          usedC.add(best);
          result.pairs.push({ ref: r, cand: C[best], how: 'fuzzy', inOrder: true });
        }
      }
    }
    R.forEach((r, i) => {
      if (!usedR.has(i)) result.missing.push(r);
    });
    C.forEach((c, j) => {
      if (!usedC.has(j)) result.extra.push(c);
    });
  }
  return result;
}

const hexToRgb = (h: string): [number, number, number] => [
  Number.parseInt(h.slice(1, 3), 16),
  Number.parseInt(h.slice(3, 5), 16),
  Number.parseInt(h.slice(5, 7), 16),
];

function srgbToLab([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

/** CIE76 colour distance between two `#rrggbb` colours. 2.3 is a just-noticeable difference. */
export function deltaE(a: string, b: string): number {
  const [l1, a1, b1] = srgbToLab(hexToRgb(a));
  const [l2, a2, b2] = srgbToLab(hexToRgb(b));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
const dp = (x: number) => `${Math.round(x * 10) / 10} dp`;
const q = (s: string) => `"${s.length > 40 ? `${s.slice(0, 37)}...` : s}"`;

/** Hints name the likely source of a difference on both sides, so an agent can act on it. */
function cssHint(n: Norm, prop: 'fontSize'): string {
  const fs = n.item.style?.fontSize;
  if (prop === 'fontSize' && fs)
    return ` Original font-size is ${Math.round(fs * 10) / 10}px: use fontSize: ${Math.round(fs * 10) / 10}.`;
  return '';
}

/** Texts a tree draws for assistive technology only (sr-only, 1 px, clipped, font-size 0): what a user cannot see but a screen reader says. */
export function hiddenLabels(tree: ElementTree, ignoreText: string[] = []): string[] {
  const out: string[] = [];
  for (const item of tree.items) {
    if (!item.visuallyHidden) continue;
    const t = normText(item.text || item.name);
    if (!t || matchesIgnore(t, ignoreText) || out.includes(t)) continue;
    out.push(t);
  }
  return out;
}

/** Every accessible name this tree gives (accessibilityLabel, aria-label, label text, button text) and its own screen-reader-only texts. */
function accessibleNames(tree: ElementTree): Set<string> {
  const names = new Set<string>();
  for (const item of tree.items) {
    const n = compact(normName(item.name));
    if (n) names.add(n);
    if (item.visuallyHidden) {
      const t = compact(normText(item.text));
      if (t) names.add(t);
    }
  }
  return names;
}

/**
 * Visually hidden labels of the original (sr-only text) must exist as an accessibility label (or hidden text) in the port.
 * They are never compared with visible text, geometry or colour: nobody sees them.
 */
function labelFindings(ref: ElementTree, cand: ElementTree, ignoreText: string[]): Finding[] {
  const have = accessibleNames(cand);
  return hiddenLabels(ref, ignoreText)
    .filter((t) => !have.has(compact(t)))
    .map<Finding>((t) => ({
      kind: 'missing',
      severity: 'error',
      message: `accessibility label ${q(t)} (visually hidden in the original) is not in the port`,
      hint: `Add accessibilityLabel=${q(t)} to the control or view it names; the original hides this text from sight but a screen reader reads it. Do not render it as visible text.`,
    }));
}

const STATE_KEYS = ['checked', 'selected', 'current', 'expanded', 'pressed', 'disabled'] as const;
const SIDES = [
  ['t', 'top'],
  ['r', 'right'],
  ['b', 'bottom'],
  ['l', 'left'],
] as const;

/**
 * What two web trees from the same browser can say beyond geometry and the text key (compare.ts `sameBrowser`): the visible
 * text of a control whose accessible name differs from it, the colour of a control's text, borders, underline, opacity and
 * the state a page declares (checked, selected, aria-current, expanded, pressed, disabled). Each is something a person sees
 * or a screen reader announces. `detail` = both trees come from the driver that reports them; without it only the text
 * and colour of controls are checked, from the fields every web capture has.
 */
function sameBrowserFindings(
  r: Norm,
  c: Norm,
  how: 'exact' | 'fuzzy',
  tol: Tolerances,
  detail: boolean,
  skipColors: boolean,
): Finding[] {
  const out: Finding[] = [];
  const both = { ref: refOf(r), cand: refOf(c) };
  const rs = r.item.style;
  const cs = c.item.style;
  if (r.kind === 'control' && c.kind === 'control') {
    const rt = compact(normText((detail ? r.item.shown : undefined) ?? r.item.text));
    const ct = compact(normText((detail ? c.item.shown : undefined) ?? c.item.text));
    if (how === 'exact' && rt && ct && rt !== ct)
      out.push({
        kind: 'text',
        severity: 'error',
        message: `${r.item.role} ${q(r.label)} reads ${q(normText((detail ? c.item.shown : undefined) ?? c.item.text))} in the port, ${q(normText((detail ? r.item.shown : undefined) ?? r.item.text))} in the original (its accessible name is the same)`,
        hint: 'The visible text of the control differs from the original even though its aria-label or name is equal: use the original string.',
        ...both,
      });
    if (!skipColors && rt && ct && rs?.fg && cs?.fg) {
      const d = deltaE(rs.fg, cs.fg);
      if (d > tol.color)
        out.push({
          kind: 'color',
          severity: 'error',
          message: `${r.item.role} ${q(r.label)} text colour ${cs.fg} vs ${rs.fg} in the original (dE ${Math.round(d)})`,
          hint: `Use color: ${rs.fg} on the control (a link or tab that is active or hovered in the original may take its colour from a class).`,
          ...both,
          value: d,
          tolerance: tol.color,
        });
    }
  }
  if (!detail) return out;
  for (const key of STATE_KEYS) {
    const a = r.item.states?.[key];
    const b = c.item.states?.[key];
    if (a !== b)
      out.push({
        kind: 'state',
        severity: 'error',
        message: `${q(r.label)} is ${key}${a === undefined ? ' (not set)' : `: ${String(a)}`} in the original and ${b === undefined ? 'not set' : String(b)} in the port`,
        hint:
          key === 'current'
            ? 'The original marks the current page with aria-current; set it on the same element (a router link class alone is not announced).'
            : `Set ${key === 'disabled' ? 'disabled/aria-disabled' : `aria-${key}`} as the original does.`,
        ...both,
      });
  }
  if (rs && cs) {
    if ((rs.decoration ?? '') !== (cs.decoration ?? ''))
      out.push({
        kind: 'style',
        severity: 'error',
        message: `${q(r.label)} text decoration is ${cs.decoration ?? 'none'} in the port, ${rs.decoration ?? 'none'} in the original`,
        hint: 'Check the underline / line-through rule (an active or hover class that was not carried over).',
        ...both,
      });
    if (Math.abs((rs.opacity ?? 1) - (cs.opacity ?? 1)) > 0.02)
      out.push({
        kind: 'style',
        severity: 'error',
        message: `${q(r.label)} opacity is ${cs.opacity ?? 1} in the port, ${rs.opacity ?? 1} in the original`,
        hint: 'Check the opacity rule of the element.',
        ...both,
      });
    for (const [k, name] of SIDES) {
      const a = rs.borders?.[k];
      const b = cs.borders?.[k];
      if (a === b) continue;
      const [aw, ac] = a ? [Number.parseFloat(a), a.slice(a.indexOf('#'))] : [0, ''];
      const [bw, bc] = b ? [Number.parseFloat(b), b.slice(b.indexOf('#'))] : [0, ''];
      const sameLine = !!a && !!b && Math.abs(aw - bw) <= 0.5 && (skipColors || deltaE(ac, bc) <= tol.color);
      if (!sameLine)
        out.push({
          kind: 'style',
          severity: 'error',
          message: `${q(r.label)} ${name} border is ${b ?? 'none'} in the port, ${a ?? 'none'} in the original`,
          hint: `Give the element the same ${name} border (an active-tab underline is usually a border or a box-shadow written on a class the port dropped).`,
          ...both,
        });
    }
  }
  return out;
}

/** The texts drawn on one control: the same words, at the same place and size, in the same style. */
function innerFindings(control: Norm, port: Norm, tol: Tolerances, worst: CompareResult['worst']): Finding[] {
  const out: Finding[] = [];
  const on = ` on ${control.item.role} ${q(control.label)}`;
  const m = match(control.inner ?? [], port.inner ?? []);
  const both = { severity: 'error' as const, ref: refOf(control), cand: refOf(port) };
  const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const marks = [...(port.item.look?.marks ?? [])];
  for (const t of m.missing) {
    // A symbol ("✕") may be drawn with views instead of a text: painted views on the control where the symbol is count as it.
    const at = centre(t.ink ?? t.rect);
    const base = centre(control.rect);
    const here = centre(port.rect);
    const drawn = marks.filter((k) => {
      const p = centre(k.rect);
      const dy = p.y - (port.item.rect.y - port.rect.y);
      return Math.hypot(p.x - here.x - (at.x - base.x), dy - here.y - (at.y - base.y)) <= tol.position;
    });
    if (/^[^\p{L}\p{N}]{1,3}$/u.test(t.label) && drawn.length) {
      const fg = t.item.look?.runs?.[0]?.fg;
      const other = drawn.find((k) => fg && k.color && deltaE(fg, k.color) > LOOK_LIMITS.color);
      if (other)
        out.push({
          kind: 'color',
          message: `${q(t.label)}${on} is drawn in ${other.color} in the port, ${fg} in the original`,
          hint: `Draw it in '${fg}'.`,
          ...both,
        });
      continue;
    }
    out.push({
      kind: 'missing',
      message: `text ${q(t.label)}${on} is in the original but not in the port`,
      hint: 'Draw this string on the control: an accessibility label is read, not seen.',
      ...both,
    });
  }
  for (const t of m.extra)
    out.push({
      kind: 'extra',
      message: `text ${q(t.label)}${on} is in the port but not in the original`,
      hint: 'The original does not draw this on the control: remove it or correct it.',
      ...both,
    });
  for (const p of m.pairs) {
    const r = p.ref;
    const c = p.cand;
    if (p.how === 'fuzzy')
      out.push({
        kind: 'text',
        message: `text${on} differs: original ${q(r.label)}, port ${q(c.label)}`,
        hint: 'Use the original string exactly.',
        ...both,
      });
    if (!p.inOrder)
      out.push({
        kind: 'order',
        message: `${q(r.label)}${on} appears in a different reading order`,
        hint: 'Reorder the children of the control.',
        ...both,
      });
    for (const f of runFindings(r, c, deltaE, on)) out.push({ ...f, ...both });
    const a = r.ink;
    const b = c.ink;
    if (!a || !b) continue;
    const near = (a0: number, a1: number, b0: number, b1: number) =>
      Math.min(Math.abs(a0 - b0), Math.abs((a0 + a1) / 2 - (b0 + b1) / 2), Math.abs(a1 - b1));
    const d = Math.hypot(near(a.x, a.x + a.w, b.x, b.x + b.w), near(a.y, a.y + a.h, b.y, b.y + b.h));
    worst.position = Math.max(worst.position, d);
    if (d > tol.position)
      out.push({
        kind: 'position',
        message: `${q(r.label)}${on} is at (${Math.round(b.x)}, ${Math.round(b.y)}) in the port, (${Math.round(a.x)}, ${Math.round(a.y)}) in the original`,
        hint: 'Check padding, alignItems, justifyContent and textAlign of the control.',
        ...both,
        value: d,
        tolerance: tol.position,
      });
    if (/^[^\p{L}\p{N}]{1,3}$/u.test(r.label)) continue; // a symbol comes from the platform's fallback font
    const dw = Math.abs(b.w - a.w);
    const dh = Math.abs(b.h - a.h);
    worst.textSize = Math.max(worst.textSize, dw / Math.max(a.w, 1), dh / Math.max(a.h, 1));
    if (dw > tol.textSize * a.w + tol.sizeSlack || dh > tol.textSize * a.h + tol.sizeSlack)
      out.push({
        kind: 'size',
        message: `${q(r.label)}${on} is ${Math.round(b.w)}x${Math.round(b.h)} dp in the port, ${Math.round(a.w)}x${Math.round(a.h)} dp in the original`,
        hint: 'Another line count, font size or line height: check numberOfLines, fontSize, lineHeight and the width of the control.',
        ...both,
        value: Math.max(dw / Math.max(a.w, 1), dh / Math.max(a.h, 1)),
        tolerance: tol.textSize,
      });
  }
  return out;
}

export function compareTrees(ref: ElementTree, cand: ElementTree, opts: CompareOptions = {}): CompareResult {
  const same = sameBrowser(ref, cand);
  // Both sides carry what the newer web driver reports (shown text, states, borders...): compare those too.
  const detail = same && !!ref.capabilities?.state && !!cand.capabilities?.state;
  const tol: Tolerances = { ...toleranceFloor(ref, cand), ...opts.tolerances };
  // Compare what both sides show: the shorter of the two visible content heights.
  const limitY = Math.min(ref.contentBottom - ref.contentTop, cand.contentBottom - cand.contentTop);
  const foldSpans = spansCapable(ref) && spansCapable(cand);
  const useLines =
    (opts.textBox ??
      (ref.capabilities?.textBox === 'lines' && cand.capabilities?.textBox === 'lines' ? 'lines' : 'ink')) ===
    'lines';
  const look = looksComparable(ref, cand);
  let R = normalise(ref, opts.ignoreText, limitY, foldSpans, useLines, look);
  let C = normalise(cand, opts.ignoreText, limitY, foldSpans, useLines, look);
  if (ref.capabilities?.boxes === false || cand.capabilities?.boxes === false) {
    R = R.filter((n) => n.kind !== 'box');
    C = C.filter((n) => n.kind !== 'box');
  }
  const m = match(R, C);
  const surfaces: SurfaceContext = {
    dE: deltaE,
    position: tol.position,
    boxSize: tol.boxSize,
    sizeSlack: tol.sizeSlack,
    top: { ref: ref.contentTop, cand: cand.contentTop },
    limit: limitY,
    seen: new Set(),
  };
  const findings: Finding[] = [];
  const pairs: Pair[] = [];
  const worst = { position: 0, textSize: 0, boxSize: 0, color: 0, typeScale: 0 };
  const roles = roleModel(ref, cand);
  const limitedRoles = new Map<string, number>();

  findings.push(...labelFindings(ref, cand, opts.ignoreText ?? []));
  for (const n of m.missing) {
    const what =
      n.kind === 'control'
        ? `${n.item.role} ${q(n.label)}`
        : n.kind === 'text'
          ? `text ${q(n.label)}`
          : n.kind;
    findings.push({
      kind: 'missing',
      severity: 'error',
      message: `${what} is in the original but not in the port`,
      hint:
        n.kind === 'control'
          ? `Add a pressable with accessibilityLabel/text ${q(n.label)} at about y=${Math.round(n.rect.y)}.`
          : n.kind === 'text'
            ? `Render this exact string in a <Text> near y=${Math.round(n.rect.y)} (check it is not clipped, hidden or split differently).`
            : `Add the ${n.kind} near (${Math.round(n.rect.x)}, ${Math.round(n.rect.y)}).`,
      ref: refOf(n),
    });
  }
  for (const n of m.extra) {
    findings.push({
      kind: 'extra',
      severity: 'error',
      message: `${n.kind === 'control' ? `${n.item.role} ${q(n.label)}` : n.kind === 'text' ? `text ${q(n.label)}` : n.kind} is in the port but not in the original`,
      hint:
        n.kind === 'text' || n.kind === 'control'
          ? `Remove it, or add it to the ignore list if it is system UI (dev banner, debug overlay).`
          : `Remove the extra ${n.kind} near (${Math.round(n.rect.x)}, ${Math.round(n.rect.y)}).`,
      cand: refOf(n),
    });
  }

  for (const p of m.pairs) {
    const { ref: r, cand: c } = p;
    const rg = r.ink ?? r.rect;
    const cg = c.ink ?? c.rect;
    const rc = { x: rg.x + rg.w / 2, y: rg.y + rg.h / 2 };
    const cc = { x: cg.x + cg.w / 2, y: cg.y + cg.h / 2 };
    const dx = cc.x - rc.x;
    const dy = cc.y - rc.y;
    const dw = cg.w / Math.max(rg.w, 1) - 1;
    const dh = cg.h / Math.max(rg.h, 1) - 1;
    const pair: Pair = { ref: r, cand: c, how: p.how, dx, dy, dw, dh };
    pairs.push(pair);

    if (p.how === 'fuzzy') {
      findings.push({
        kind: 'text',
        severity: 'error',
        message: `text differs: original ${q(r.label)}, port ${q(c.label)}`,
        hint: `Use the original string exactly (copy from the web source or i18n file).`,
        ref: refOf(r),
        cand: refOf(c),
      });
    }
    if (!p.inOrder) {
      findings.push({
        kind: 'order',
        severity: 'error',
        message: `${q(r.label)} appears in a different reading order`,
        hint: `Original order index ${r.index}, port ${c.index}. Reorder the sibling views to match the web DOM order.`,
        ref: refOf(r),
        cand: refOf(c),
      });
    }
    // An image's accessible name (alt, aria-label, aria-labelledby) is what a screen reader says for it and what shows when
    // it does not load; an emptied or changed alt draws nothing, so neither the pixels nor the geometry see it (#306).
    // Web trees on both sides only: there `name` is the same accessible-name computation.
    if (same && r.kind === 'image' && c.kind === 'image') {
      const rn = normName(r.item.name);
      const cn = normName(c.item.name);
      if (rn !== cn)
        findings.push({
          kind: 'text',
          severity: 'error',
          message: `image ${rn ? q(rn) : '(no name)'} is ${cn ? `named ${q(cn)}` : 'without a name'} in the port (alt or aria-label)`,
          hint: rn
            ? `Give the image the original's alt text (or aria-label for an icon): ${q(rn)}.`
            : 'The original image has no accessible name (empty alt or none): remove the alt or aria-label the port added.',
          ref: refOf(r),
          cand: refOf(c),
        });
    }
    if (foldSpans && r.kind === 'text' && c.kind === 'text' && p.how === 'exact')
      findings.push(...spanFindings(r, c, tol));
    if (r.kind === 'control' && roles.limited(r.item.role, c.item.role)) {
      const k = `${r.item.role}/${c.item.role}`;
      limitedRoles.set(k, (limitedRoles.get(k) ?? 0) + 1);
    } else if (roles.family(r.item.role) !== roles.family(c.item.role) && r.kind === 'control') {
      findings.push({
        kind: 'role',
        severity: 'error',
        message: `${q(r.label)} is a ${r.item.role} in the original and a ${c.item.role} in the port`,
        hint:
          r.item.role === 'button'
            ? `Make it a Pressable with accessibilityRole="button".`
            : `Match the semantic role (${r.item.role}) of the original.`,
        ref: refOf(r),
        cand: refOf(c),
      });
    }

    // Position is judged by anchors: an item is where it should be if its left, centre or right edge
    // (and its top, middle or bottom) lands within tolerance. A string that renders 5 % wider in
    // another font keeps its left edge but moves its centre by half the difference.
    const anchor = (a0: number, a1: number, b0: number, b1: number) =>
      Math.min(Math.abs(a0 - b0), Math.abs((a0 + a1) / 2 - (b0 + b1) / 2), Math.abs(a1 - b1));
    const posDist = Math.hypot(
      anchor(rg.x, rg.x + rg.w, cg.x, cg.x + cg.w),
      anchor(rg.y, rg.y + rg.h, cg.y, cg.y + cg.h),
    );
    worst.position = Math.max(worst.position, posDist);
    if (posDist > tol.position) {
      const axis =
        Math.abs(dy) >= Math.abs(dx)
          ? `${dy > 0 ? 'lower' : 'higher'} by ${dp(Math.abs(dy))}`
          : `${dx > 0 ? 'right' : 'left'} by ${dp(Math.abs(dx))}`;
      findings.push({
        kind: 'position',
        severity: 'error',
        message: `${q(r.label)} is ${axis} than in the original`,
        hint: `Check margin/padding/gap on the parents above it; the original is at y=${Math.round(r.rect.y)} x=${Math.round(r.rect.x)}.`,
        ref: refOf(r),
        cand: refOf(c),
        value: posDist,
        tolerance: tol.position,
      });
    }

    // Symbol-only text (icons drawn as Unicode: arrows, shapes) is drawn by whatever fallback font the
    // platform has, so its ink size is not comparable; its existence and position still are.
    const symbolOnly = r.kind === 'text' && /^[^\p{L}\p{N}]{1,3}$/u.test(r.label);
    const rel = r.kind === 'text' ? tol.textSize : tol.boxSize;
    const wOver = Math.abs(cg.w - rg.w) > rel * rg.w + tol.sizeSlack;
    const hOver = Math.abs(cg.h - rg.h) > rel * rg.h + tol.sizeSlack;
    const sizeKey = r.kind === 'text' ? 'textSize' : 'boxSize';
    if (!symbolOnly) worst[sizeKey] = Math.max(worst[sizeKey], Math.abs(dw), Math.abs(dh));
    if ((wOver || hOver) && !symbolOnly) {
      const heightOnly = hOver && !wOver;
      findings.push({
        kind: 'size',
        severity: 'error',
        message: `${q(r.label)} is ${Math.round(cg.w)}x${Math.round(cg.h)} dp, original ${Math.round(rg.w)}x${Math.round(rg.h)} dp (${pct(dw)} wide, ${pct(dh)} tall)`,
        hint:
          r.kind === 'text'
            ? heightOnly
              ? `Different line count or line height: check numberOfLines, width of the container and lineHeight.`
              : `Check fontSize/letterSpacing and the container width.${cssHint(r, 'fontSize')}`
            : `Check width/height/padding of this ${r.kind}.`,
        ref: refOf(r),
        cand: refOf(c),
        value: Math.max(Math.abs(dw), Math.abs(dh)),
        tolerance: rel,
      });
    }

    if (r.kind === 'text' && p.how === 'exact') {
      // Type scale: per-line text height. Same wrap count and a different height = different font size.
      const ratio = cg.h / Math.max(rg.h, 1);
      const scaleDev = Math.abs(ratio - 1);
      worst.typeScale = Math.max(worst.typeScale, scaleDev);
      const bothFont = r.item.style?.fontSize && c.item.style?.fontSize;
      if (bothFont && r.item.style && c.item.style) {
        const fr = (c.item.style.fontSize as number) / (r.item.style.fontSize as number) - 1;
        if (Math.abs(fr) > tol.typeScale) {
          findings.push({
            kind: 'type-scale',
            severity: 'error',
            message: `${q(r.label)} font size ${c.item.style.fontSize} vs ${r.item.style.fontSize} in the original (${pct(fr)})`,
            hint: `Use fontSize: ${r.item.style.fontSize}.`,
            ref: refOf(r),
            cand: refOf(c),
            value: Math.abs(fr),
            tolerance: tol.typeScale,
          });
        }
      }
    }

    if (look && !opts.skipColors) {
      for (const f of lookFindings(r, c, surfaces, r.kind))
        findings.push({ severity: 'error', ...f, ref: refOf(r), cand: refOf(c) });
      if (r.kind === 'control') findings.push(...innerFindings(r, c, tol, worst));
    }
    if (same) findings.push(...sameBrowserFindings(r, c, p.how, tol, detail, !!opts.skipColors));

    // Colours sampled under a blurring backdrop are compared like any other: the original draws them the same every time (dE 0.00
    // on 258 colours, web twice, docs/trust/expo-blur-noise.md), so a port that draws them differently (no blur, another scrim)
    // looks different and is reported.
    if (!opts.skipColors) {
      const rs = r.item.style;
      const cs = c.item.style;
      if (r.kind === 'text' && rs?.fg && cs?.fg) {
        const d = deltaE(rs.fg, cs.fg);
        pair.colorDelta = d;
        worst.color = Math.max(worst.color, d);
        if (d > tol.color) {
          findings.push({
            kind: 'color',
            severity: 'error',
            message: `${q(r.label)} text colour ${cs.fg} vs ${rs.fg} in the original (dE ${Math.round(d)})`,
            hint: `Use color: '${rs.fg}'.`,
            ref: refOf(r),
            cand: refOf(c),
            value: d,
            tolerance: tol.color,
          });
        }
      }
      if ((r.kind === 'box' || r.kind === 'control') && rs?.bg && cs?.bg) {
        const d = deltaE(rs.bg, cs.bg);
        pair.bgDelta = d;
        worst.color = Math.max(worst.color, d);
        if (d > tol.color) {
          findings.push({
            kind: 'background',
            severity: 'error',
            message: `${r.kind} ${q(r.label)} background ${cs.bg} vs ${rs.bg} in the original (dE ${Math.round(d)})`,
            hint: `Use backgroundColor: '${rs.bg}'.`,
            ref: refOf(r),
            cand: refOf(c),
            value: d,
            tolerance: tol.color,
          });
        }
      }
    }
  }

  // Relations: consecutive matched texts/controls must keep their row/column relationship.
  const ordered = readingOrder(
    pairs
      .filter((p) => p.ref.kind === 'text' || p.ref.kind === 'control')
      .map((p) => ({ ...p, rect: p.ref.rect, at: p.ref.at })),
    true,
  );
  const relOf = (a: Rect, b: Rect): 'same-row' | 'below' | 'above' => {
    const ac = a.y + a.h / 2;
    const bc = b.y + b.h / 2;
    const th = Math.min(a.h, b.h) / 2;
    if (Math.abs(ac - bc) <= th) return 'same-row';
    return bc > ac ? 'below' : 'above';
  };
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1];
    const b = ordered[i];
    const rr = relOf(a.ref.at ?? a.ref.rect, b.ref.at ?? b.ref.rect);
    const cr = relOf(a.cand.at ?? a.cand.rect, b.cand.at ?? b.cand.rect);
    if (rr !== cr) {
      findings.push({
        kind: 'relation',
        severity: 'error',
        message: `${q(b.ref.label)} is ${rr === 'same-row' ? 'beside' : rr === 'below' ? 'below' : 'above'} ${q(a.ref.label)} in the original but ${cr === 'same-row' ? 'beside' : cr === 'below' ? 'below' : 'above'} it in the port`,
        hint: `Check flexDirection (row vs column) and flexWrap on the shared parent.`,
        ref: refOf(b.ref),
        cand: refOf(b.cand),
      });
    }
  }

  const refCount = R.length;
  const matched = m.pairs.length;
  const errors = findings.filter((f) => f.severity === 'error');
  return {
    verdict: errors.length === 0 ? 'pass' : 'fail',
    coverage: refCount === 0 ? 1 : matched / refCount,
    counts: { ref: R.length, cand: C.length, matched, missing: m.missing.length, extra: m.extra.length },
    worst,
    tolerances: tol,
    pairs,
    findings,
    notes: limitedRoles.size
      ? [
          {
            kind: 'role-precision',
            severity: 'info',
            message: `Role precision limited by platform: ${[...limitedRoles.keys()].join(', ')} cannot be told apart in this tree, so controls were compared as one actionable family. A link that became a button (or the reverse) is not detectable here.`,
            count: [...limitedRoles.values()].reduce((a, b) => a + b, 0),
            roles: [...limitedRoles.keys()],
          },
        ]
      : [],
  };
}
