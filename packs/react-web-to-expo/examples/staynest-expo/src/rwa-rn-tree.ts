/**
 * rwa-rn-tree: an in-app element tree source for React Native / Expo ports. DEV / GATE BUILDS ONLY.
 *
 * Why: `uiautomator` cannot say what a React Native app knows. It merges nested `<Text>` spans into one
 * node, it has no link role, no font sizes, no colours. This module reads the React host (fiber) tree
 * of your own app instead and reports, for every Text, control, image and text input: the layout frame
 * in dp, the text including nested spans with their styles, accessibilityRole (link and button stay
 * different), accessibilityLabel, testID and colours. `rwa` turns the dump into the same neutral
 * element tree as every other source (`src/modes/app/structural/adapters/rn-tree.ts`).
 *
 * Copy this one file into the port (for example `src/rwa-rn-tree.ts`). It has no imports: React and
 * React Native are `require`d lazily, only when the gate build starts it.
 *
 * Use (see docs/rn-tree.md):
 *
 *   // app/_layout.tsx
 *   const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;
 *   ...
 *   const root = <Frame />;
 *   return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
 *
 * The `__DEV__ && ...` condition is constant-folded by Metro, so a production bundle does not contain
 * this file at all (`scripts/rn-tree-prod-check.mjs` proves it on a real export). Never ship it on.
 *
 * Transport: the app polls `GET <endpoint>/request` (the gate harness runs the collector; the phone
 * reaches it through `adb reverse`). When the answer is `{ "id": "..." }` the app dumps its tree and
 * POSTs it to `<endpoint>/tree?id=<id>`. The same dump is available in the app as
 * `globalThis.__RWA_TREE__.dump()`.
 *
 * Internal, versioned: the dump format is `rwa.rn-tree.v0`.
 */

export const RN_TREE_SCHEMA = 'rwa.rn-tree.v0';

export interface DumpSpan {
  text: string;
  /** `#rrggbb` text colour in effect for this span (inherited from parent Texts), when it is a plain colour. */
  fg?: string;
  fontWeight?: number;
  fontSize?: number;
  italic?: boolean;
  /** A nested Text that is a link (accessibilityRole/role "link"). */
  link?: boolean;
}

/** `label` = a view that only carries an accessibility label (no role, no press handler): a name without a visible text. */
export type DumpKind = 'text' | 'control' | 'image' | 'textbox' | 'label';

/** One run of drawn text with what decides how it looks. Colours are composited (alpha and opacity applied) over what is behind them. */
export interface LookRun {
  text: string;
  fg?: string;
  bg?: string;
  fontSize: number;
  fontWeight: number;
  italic?: boolean;
  decoration?: string;
  transform?: string;
  spacing?: number;
}

/** A painted view: the nearest one around an item is what the item sits on. `bg` is `image` when a gradient or a picture is painted. */
export interface LookSurface {
  rect: Frame;
  bg?: string;
  radius: number;
  borders: { t?: [number, string]; r?: [number, string]; b?: [number, string]; l?: [number, string] };
}

/** The declared look of a node: what the source asks the platform to draw (`ItemLook` of rewrite-anything). */
export interface NodeLook {
  runs?: LookRun[];
  textRect?: Frame;
  lines?: number;
  align?: 'left' | 'center' | 'right';
  maxLines?: number;
  bg?: string;
  surface?: LookSurface;
  /** The frame of the painted view around the node could not be read: its surface is not comparable. */
  surfaceUnknown?: boolean;
  placeholder?: { text: string; color?: string };
  value?: string;
  icon?: string;
  inControl?: boolean;
  /** Controls: painted views with nothing in them (an icon drawn with views). */
  marks?: Array<{ rect: Frame; color?: string }>;
}

export interface DumpNode {
  kind: DumpKind;
  /** Neutral role: text, heading, button, link, textbox, checkbox, switch, image. */
  role: string;
  /** Accessible name: accessibilityLabel / aria-label, else the text of the children for named-by-content roles. */
  name: string;
  /** Text this node draws, nested spans included, whitespace collapsed. */
  text: string;
  /** Spans of a Text node in order; absent for non-text nodes. */
  spans?: DumpSpan[];
  /** Layout frame in dp, relative to the app window. */
  frame: { x: number; y: number; w: number; h: number };
  /**
   * Text nodes only: the bounding box of the laid-out text lines in dp, window coordinates (padding and border of the Text
   * excluded, the container's stretch excluded): what the text engine drew, from `onTextLayout`. Absent when no line
   * measurement arrived (the Text was not rendered through the patched `Text`, see `installTextLayoutPatch`).
   */
  textRect?: { x: number; y: number; w: number; h: number };
  depth: number;
  interactive: boolean;
  disabled?: boolean;
  /** Inside an accessibility-hidden subtree: drawn, but not part of the accessibility tree. */
  hidden?: boolean;
  testID?: string;
  nativeID?: string;
  /** Host component name (RCTText, RCTView, ...). For fix hints only. */
  type: string;
  style?: { fg?: string; bg?: string; fontSize?: number; fontWeight?: number; italic?: boolean };
  /** Selected / checked state the node reports (accessibilityState, Switch value). */
  checked?: boolean;
  /** States the node declares for assistive technology; only the ones that are on. */
  states?: { checked?: boolean; selected?: boolean; disabled?: boolean; expanded?: boolean };
  look?: NodeLook;
}

export interface TreeDump {
  schema: typeof RN_TREE_SCHEMA;
  /** Free-form producer info (react-native version when known). */
  producer: { name: 'rwa-rn-tree'; reactNative?: string; textLayout?: boolean; look?: boolean };
  /** The app window in dp and the pixel ratio / font scale it runs at. */
  window: { w: number; h: number; scale: number; fontScale: number };
  /** Frame of the RwaTreeRoot view, dp relative to the window. */
  root: { x: number; y: number; w: number; h: number };
  nodes: DumpNode[];
  /** Nodes the walker found but could not frame (diagnostics, never compared). */
  dropped?: Array<{ type: string; text: string; reason: string }>;
}

/* ---------------------------------------------------------------- fiber model (structural, no React types) */

interface Fiber {
  tag?: number;
  type?: unknown;
  memoizedProps?: unknown;
  stateNode?: unknown;
  child?: Fiber | null;
  sibling?: Fiber | null;
}

const HOST_COMPONENT = 5;
const HOST_TEXT = 6;

type Props = Record<string, unknown>;
type Frame = { x: number; y: number; w: number; h: number };

/** What the walker needs from the host; the real implementation reads the fiber's public instance. */
export interface WalkEnv {
  frameOf(fiber: Fiber): Frame | Promise<Frame | null> | null;
  /** App window in dp: a painted view that fills it is the page, not a surface. Default: no view is the page. */
  window?: { w: number; h: number };
}

/* ---------------------------------------------------------------- styles and colours */

/** Flattens a React Native style value (objects, arrays, nested arrays, falsy entries) into one object. */
export function flattenStyle(style: unknown): Props {
  if (!style) return {};
  if (Array.isArray(style)) {
    const out: Props = {};
    for (const s of style) Object.assign(out, flattenStyle(s));
    return out;
  }
  return typeof style === 'object' ? { ...(style as Props) } : {};
}

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  gray: '#808080',
  grey: '#808080',
  yellow: '#ffff00',
  orange: '#ffa500',
  purple: '#800080',
};

const h2 = (n: number) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');

/**
 * `#rrggbb` of an opaque-enough colour value (hex, rgb(a), a few names, or React Native's processed
 * ARGB number). Returns undefined when it cannot be read or is nearly transparent.
 */
export function toHex(c: unknown): string | undefined {
  if (typeof c === 'number') {
    const n = c >>> 0;
    const a = (n >>> 24) & 255;
    if (a < 13) return undefined;
    return `#${h2((n >>> 16) & 255)}${h2((n >>> 8) & 255)}${h2(n & 255)}`;
  }
  if (typeof c !== 'string') return undefined;
  const s = c.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return `#${[...m[1]].map((x) => x + x).join('')}`;
  m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) return `#${m[1]}`;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})$/.exec(s);
  if (m) return Number.parseInt(m[2], 16) < 13 ? undefined : `#${m[1]}`;
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    const a = p.length > 3 ? Number(p[3]) : 1;
    if (a < 0.05) return undefined;
    return `#${h2(Number(p[0]))}${h2(Number(p[1]))}${h2(Number(p[2]))}`;
  }
  return undefined;
}

/** A colour with its alpha, or null when it cannot be read. `undefined` in = not declared. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
export function rgbaOf(c: unknown): Rgba | null {
  if (typeof c === 'number') {
    const n = c >>> 0;
    return { r: (n >>> 16) & 255, g: (n >>> 8) & 255, b: n & 255, a: ((n >>> 24) & 255) / 255 };
  }
  if (typeof c !== 'string') return null;
  const s = c.trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let h = NAMED[s] ?? s;
  if (/^#[0-9a-f]{3,4}$/.test(h)) h = `#${[...h.slice(1)].map((x) => x + x).join('')}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(h)) {
    const v = (i: number) => Number.parseInt(h.slice(i, i + 2), 16);
    return { r: v(1), g: v(3), b: v(5), a: h.length === 9 ? v(7) / 255 : 1 };
  }
  const m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    const part = (x: string, full: number) => (x.endsWith('%') ? (Number.parseFloat(x) / 100) * full : Number(x));
    const [r, g, b] = p.slice(0, 3).map((x) => part(x, 255));
    const a = p.length > 3 ? part(p[3], 1) : 1;
    return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null;
  }
  return null;
}

/** `top` over `under`. */
const over = (under: Rgba, top: Rgba, a = top.a): Rgba => {
  const mix = (x: number, y: number) => y * a + x * (1 - a);
  return { r: mix(under.r, top.r), g: mix(under.g, top.g), b: mix(under.b, top.b), a: 1 };
};
const hexOf = (c: Rgba) => `#${h2(c.r)}${h2(c.g)}${h2(c.b)}`;
/** A view with opacity is drawn as a group, then mixed with what is behind it. */
interface Group {
  behind: Rgba;
  opacity: number;
}
/** The colour on the screen of a colour inside these groups (outermost first). */
const seen = (c: Rgba, groups: Group[]) => hexOf(groups.reduceRight((x, g) => over(g.behind, x, g.opacity), c));

function weightOf(w: unknown): number | undefined {
  if (w === undefined || w === null) return undefined;
  if (w === 'bold') return 700;
  if (w === 'normal') return 400;
  const n = Number(w);
  return Number.isFinite(n) ? n : undefined;
}

/* ---------------------------------------------------------------- roles */

const ROLE_MAP: Record<string, string> = {
  button: 'button',
  imagebutton: 'button',
  link: 'link',
  header: 'heading',
  heading: 'heading',
  img: 'image',
  image: 'image',
  checkbox: 'checkbox',
  radio: 'checkbox',
  switch: 'switch',
  search: 'textbox',
  tab: 'button',
  menuitem: 'button',
  list: 'list',
  listitem: 'listitem',
};

const NAMED_BY_CONTENT = new Set(['button', 'link', 'heading', 'checkbox', 'switch']);
const CONTROLS = new Set(['button', 'link', 'textbox', 'checkbox', 'switch']);

const roleProp = (p: Props): string | undefined => {
  const r = (p.accessibilityRole ?? p.role) as string | undefined;
  return r ? ROLE_MAP[String(r)] : undefined;
};

const isText = (t: unknown) => t === 'RCTText' || t === 'RCTVirtualText' || t === 'Text';
const isInput = (t: unknown) => typeof t === 'string' && /TextInput/.test(t);
// react-native-svg draws an icon in its own host view; the web tree lists an <svg> as an image.
const isSvg = (t: unknown) => typeof t === 'string' && /^RNSVGSvg/.test(t);
const isImage = (t: unknown) => typeof t === 'string' && (/ImageView|Image$/.test(t) || isSvg(t));
const isGradient = (t: unknown) => typeof t === 'string' && /LinearGradient/.test(t);
const isSwitch = (t: unknown) => typeof t === 'string' && /Switch/.test(t);

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Pressable / Touchable / Text onPress all set these on the host node. */
const hasPress = (p: Props, type?: unknown) =>
  // A ScrollView registers responder handlers too, but it is a container, never a control.
  !/ScrollView|RCTSafeAreaView|ModalHostView/.test(String(type)) &&
  (typeof p.onClick === 'function' || typeof p.onResponderGrant === 'function');

/** The states a control declares (accessibilityState or aria-*), only those that are on. */
const statesOf = (p: Props): DumpNode['states'] | undefined => {
  const s = (p.accessibilityState ?? {}) as Props;
  const on = {
    ...(s.checked === true || p['aria-checked'] === true ? { checked: true } : {}),
    ...(s.selected === true || p['aria-selected'] === true ? { selected: true } : {}),
    ...(s.disabled === true || p['aria-disabled'] === true || p.disabled === true || p.editable === false ? { disabled: true } : {}),
    ...(s.expanded === true || p['aria-expanded'] === true ? { expanded: true } : {}),
  };
  return Object.keys(on).length ? on : undefined;
};

const hiddenProp = (p: Props) =>
  p['aria-hidden'] === true ||
  p.accessibilityElementsHidden === true ||
  p.importantForAccessibility === 'no-hide-descendants';

/* ---------------------------------------------------------------- text content */

interface TextCtx {
  fg?: string;
  fontSize?: number;
  fontWeight?: number;
  italic?: boolean;
}

const spanOf = (text: string, c: TextCtx, link: boolean): DumpSpan => ({
  text,
  ...(c.fg ? { fg: c.fg } : {}),
  ...(c.fontWeight !== undefined ? { fontWeight: c.fontWeight } : {}),
  ...(c.fontSize !== undefined ? { fontSize: c.fontSize } : {}),
  ...(c.italic ? { italic: true } : {}),
  ...(link ? { link: true } : {}),
});

/** Collects the spans of one Text subtree (`fiber` is the host Text). Raw strings are HostText fibers. */
function collectSpans(fiber: Fiber, inherited: TextCtx, out: DumpSpan[], linkAbove = false): void {
  const p = (fiber.memoizedProps ?? {}) as Props;
  const st = flattenStyle(p.style);
  const here: TextCtx = {
    fg: toHex(st.color) ?? inherited.fg,
    fontSize: typeof st.fontSize === 'number' ? st.fontSize : inherited.fontSize,
    fontWeight: weightOf(st.fontWeight) ?? inherited.fontWeight,
    italic: st.fontStyle === 'italic' ? true : st.fontStyle === 'normal' ? false : inherited.italic,
  };
  const link = linkAbove || roleProp(p) === 'link';
  for (let k = fiber.child ?? null; k; k = k.sibling ?? null) {
    if (k.tag === HOST_TEXT) {
      const t = typeof k.memoizedProps === 'string' ? k.memoizedProps : '';
      if (t) out.push(spanOf(t, here, link));
    } else if (k.tag === HOST_COMPONENT && isText(k.type)) {
      collectSpans(k, here, out, link);
    } else if (k.tag !== HOST_COMPONENT) {
      // a wrapper component between Texts (rare): look through it
      collectSpansThrough(k, here, out, link);
    }
  }
  if (typeof p.children === 'string' && !fiber.child) out.push(spanOf(p.children, here, false));
}

function collectSpansThrough(f: Fiber, ctx: TextCtx, out: DumpSpan[], link: boolean): void {
  for (let k = f.child ?? null; k; k = k.sibling ?? null) {
    if (k.tag === HOST_TEXT) {
      const t = typeof k.memoizedProps === 'string' ? k.memoizedProps : '';
      if (t) out.push(spanOf(t, ctx, link));
    } else if (k.tag === HOST_COMPONENT && isText(k.type)) collectSpans(k, ctx, out, link);
    else if (k.tag !== HOST_COMPONENT) collectSpansThrough(k, ctx, out, link);
  }
}

/** Text of every Text below a fiber (for the name of a button or link). */
function descendantText(fiber: Fiber): string {
  const parts: string[] = [];
  const rec = (f: Fiber | null | undefined) => {
    for (let k = f?.child ?? null; k; k = k.sibling ?? null) {
      if (k.tag === HOST_TEXT) {
        if (typeof k.memoizedProps === 'string') parts.push(k.memoizedProps);
      } else {
        const p = (k.memoizedProps ?? {}) as Props;
        if (k.tag === HOST_COMPONENT && (hiddenProp(p) || flattenStyle(p.style).display === 'none')) continue;
        if (k.tag === HOST_COMPONENT && isText(k.type)) {
          const s: DumpSpan[] = [];
          collectSpans(k, {}, s);
          parts.push(s.map((x) => x.text).join(''));
        } else rec(k);
      }
    }
  };
  rec(fiber);
  return collapse(parts.join(' '));
}

/* ---------------------------------------------------------------- declared look */

/** What is behind and around a node: the colour inside its opacity groups, those groups, the nearest painted view (index in the walk), inside a control. */
interface Paint {
  bg: Rgba;
  image: boolean;
  groups: Group[];
  box?: BoxInfo;
  /** The control the node is in. */
  control?: Pending;
}
interface BoxInfo {
  fiber: Fiber;
  up?: BoxInfo;
  bg?: string;
  radius: number | string;
  borders: LookSurface['borders'];
  /** Something is drawn in it (text, field, image, another painted view). */
  filled: boolean;
  frame?: Frame | null;
}
const PAGE: Paint = { bg: { r: 255, g: 255, b: 255, a: 1 }, image: false, groups: [] };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
/** React Native draws a Text without a declared size at 14 and without a declared colour in black. */
const RN_FONT_SIZE = 14;

const bordersOf = (st: Props, bg: Rgba, groups: Group[]): LookSurface['borders'] => {
  const out: LookSurface['borders'] = {};
  const sides = [
    ['t', 'Top', 'Top'],
    ['r', 'Right', 'End'],
    ['b', 'Bottom', 'Bottom'],
    ['l', 'Left', 'Start'],
  ] as const;
  for (const [k, side, logical] of sides) {
    const w = num(st[`border${side}Width`]) ?? num(st[`border${logical}Width`]) ?? num(st.borderWidth) ?? 0;
    const c = rgbaOf(st[`border${side}Color`] ?? st[`border${logical}Color`] ?? st.borderColor ?? '#000000');
    if (w > 0 && c && c.a > 0.03) out[k] = [Math.round(w * 100) / 100, seen(over(bg, c), groups)];
  }
  return out;
};

/** The paint state inside a view, and the box it paints when it paints one. */
function enter(f: Fiber, st: Props, p: Paint): Paint {
  const opacity = num(st.opacity) ?? 1;
  const groups = opacity < 1 ? [...p.groups, { behind: p.bg, opacity }] : p.groups;
  const own = rgbaOf(st.backgroundColor) ?? { ...BLACK, a: 0 };
  const bg = over(p.bg, own);
  const gradient = isGradient(f.type);
  const image = gradient || (p.image && (own.a < 0.99 || opacity < 1));
  const borders = bordersOf(st, bg, groups);
  const paints = gradient || Object.keys(borders).length > 0 || seen(bg, groups) !== seen(p.bg, p.groups);
  if (!paints) return { ...p, bg, image, groups };
  if (p.box) p.box.filled = true;
  const radius = (st.borderTopLeftRadius ?? st.borderTopStartRadius ?? st.borderRadius ?? 0) as number | string;
  return {
    ...p,
    bg,
    image,
    groups,
    box: { fiber: f, ...(p.box ? { up: p.box } : {}), bg: image ? 'image' : seen(bg, groups), radius, borders, filled: false },
  };
}

interface RunCtx {
  fg: Rgba;
  bg: Rgba;
  ownBg: boolean;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  decoration?: string;
  transform?: string;
  spacing?: number;
}

/** The runs of a Text (`fiber` is the host Text) with every inherited property resolved, defaults included. */
function runsOf(fiber: Fiber, paint: Paint): LookRun[] {
  const out: LookRun[] = [];
  const read = (f: Fiber, up: RunCtx, root: boolean): void => {
    const p = (f.memoizedProps ?? {}) as Props;
    const st = flattenStyle(p.style);
    const own = root ? null : rgbaOf(st.backgroundColor);
    const line = st.textDecorationLine as string | undefined;
    const here: RunCtx = {
      fg: rgbaOf(st.color) ?? up.fg,
      bg: own && own.a > 0.03 ? over(up.bg, own) : up.bg,
      ownBg: up.ownBg || (!!own && own.a > 0.03),
      fontSize: num(st.fontSize) ?? up.fontSize,
      fontWeight: weightOf(st.fontWeight) ?? up.fontWeight,
      italic: st.fontStyle === 'italic' ? true : st.fontStyle === 'normal' ? false : up.italic,
      decoration: line === undefined ? up.decoration : line === 'none' ? undefined : line.split(' ').sort().join(' '),
      transform:
        st.textTransform === undefined ? up.transform : st.textTransform === 'none' ? undefined : String(st.textTransform),
      spacing: num(st.letterSpacing) ?? up.spacing,
    };
    const push = (text: string) => {
      if (!text) return;
      out.push({
        text,
        fg: seen(over(here.bg, here.fg), paint.groups),
        ...(here.ownBg ? { bg: seen(here.bg, paint.groups) } : {}),
        fontSize: here.fontSize,
        fontWeight: here.fontWeight,
        ...(here.italic ? { italic: true } : {}),
        ...(here.decoration ? { decoration: here.decoration } : {}),
        ...(here.transform ? { transform: here.transform } : {}),
        ...(here.spacing ? { spacing: here.spacing } : {}),
      });
    };
    const through = (g: Fiber): void => {
      for (let k = g.child ?? null; k; k = k.sibling ?? null) {
        if (k.tag === HOST_TEXT) push(typeof k.memoizedProps === 'string' ? k.memoizedProps : '');
        else if (k.tag === HOST_COMPONENT && isText(k.type)) read(k, here, false);
        else if (k.tag !== HOST_COMPONENT) through(k);
      }
    };
    through(f);
    if (typeof p.children === 'string' && !f.child) push(p.children);
  };
  read(
    fiber,
    { fg: BLACK, bg: paint.bg, ownBg: false, fontSize: RN_FONT_SIZE, fontWeight: 400, italic: false },
    true,
  );
  return out;
}

const alignOf = (st: Props): 'left' | 'center' | 'right' =>
  st.textAlign === 'center' ? 'center' : st.textAlign === 'right' || st.textAlign === 'end' ? 'right' : 'left';

/** A brush of react-native-svg (`stroke`, `fill`): a colour, or `currentColor` (type 2) which is the icon's `color`. */
function brushOf(b: unknown, current: unknown): Rgba | null {
  if (b === undefined || b === null || b === 'none') return null;
  if (b === 'currentColor') return rgbaOf(current);
  if (typeof b === 'object') {
    const o = b as { type?: number; payload?: unknown };
    return o.type === 2 ? rgbaOf(current) : o.type === 0 ? rgbaOf(o.payload) : null;
  }
  return rgbaOf(b);
}
/** Line colour (else fill colour) of the first shape of an icon. */
function iconColour(svg: Fiber): Rgba | null {
  const p = (svg.memoizedProps ?? {}) as Props;
  const current = p.color ?? p.tintColor ?? flattenStyle(p.style).color;
  let found: Rgba | null = null;
  const rec = (f: Fiber, stroke: unknown, fill: unknown): void => {
    for (let k = f.child ?? null; k && !found; k = k.sibling ?? null) {
      const q = (k.memoizedProps ?? {}) as Props;
      const s = k.tag === HOST_COMPONENT ? (q.stroke ?? stroke) : stroke;
      const l = k.tag === HOST_COMPONENT ? (q.fill ?? fill) : fill;
      if (k.tag === HOST_COMPONENT && /Path|Circle|Rect|Line|Ellipse|Poly/.test(String(k.type))) found = brushOf(s, current) ?? brushOf(l, current);
      else rec(k, s, l);
    }
  };
  rec(svg, p.stroke, p.fill);
  return found;
}

/** An icon font draws a picture with a private-use character: no reader of the screen sees a text there. */
const ICON_GLYPHS = /^[\uE000-\uF8FF\u{F0000}-\u{10FFFD}\s]+$/u;

/* ---------------------------------------------------------------- the walk */

interface Pending {
  node: Omit<DumpNode, 'frame'>;
  fiber: Fiber;
  /** The Text's measured lines (dp, relative to its content box) and its padding and border, for `textRectOf`. */
  lines?: TextLine[];
  box?: Props;
  look: NodeLook;
  surface?: BoxInfo;
  marks?: BoxInfo[];
}

/** One line as `onTextLayout` reports it (dp, relative to the Text's content box). */
export interface TextLine {
  x: number;
  y: number;
  width: number;
  height: number;
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/**
 * Bounding box of the measured lines in window coordinates: the frame of the Text plus its border and padding (the lines are
 * relative to the content box) plus each line's own offset (alignment), width and height. Returns undefined without lines.
 */
export function textRectOf(frame: Frame, style: Props, lines: TextLine[] | undefined): Frame | undefined {
  const ls = (lines ?? []).filter((l) => l && num(l.width) !== undefined && num(l.height) !== undefined);
  if (!ls.length) return undefined;
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = num(style[k]);
      if (v !== undefined) return v;
    }
    return 0;
  };
  const left = pick('borderLeftWidth', 'borderStartWidth', 'borderWidth') + pick('paddingLeft', 'paddingStart', 'paddingHorizontal', 'padding');
  const top = pick('borderTopWidth', 'borderWidth') + pick('paddingTop', 'paddingVertical', 'padding');
  const x0 = Math.min(...ls.map((l) => l.x ?? 0));
  const y0 = Math.min(...ls.map((l) => l.y ?? 0));
  const x1 = Math.max(...ls.map((l) => (l.x ?? 0) + l.width));
  const y1 = Math.max(...ls.map((l) => (l.y ?? 0) + l.height));
  return { x: frame.x + left + x0, y: frame.y + top + y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * Walks the host tree below `start` (inclusive) in reading order and returns the nodes with frames.
 * Pure: everything host-specific goes through `env.frameOf`, so it runs on a synthetic fiber tree in tests.
 */
export async function walkHostTree(
  start: Fiber,
  env: WalkEnv,
  dropped?: Array<{ type: string; text: string; reason: string }>,
): Promise<DumpNode[]> {
  const pending: Pending[] = [];
  const boxes: BoxInfo[] = [];
  const lookFrom = (paint: Paint): NodeLook => ({
    bg: paint.image ? 'image' : seen(paint.bg, paint.groups),
    ...(paint.control ? { inControl: true } : {}),
  });
  const add = (n: Omit<Pending, 'look'> & { look?: NodeLook }, paint: Paint): Pending => {
    const full: Pending = { ...n, look: { ...lookFrom(paint), ...n.look }, ...(paint.box ? { surface: paint.box } : {}) };
    if (paint.box) paint.box.filled = true;
    pending.push(full);
    return full;
  };

  const visit = (f: Fiber, depth: number, hiddenAbove: boolean, around: Paint): void => {
    if (f.tag === HOST_COMPONENT) {
      const p = (f.memoizedProps ?? {}) as Props;
      const st = flattenStyle(p.style);
      if (st.display === 'none' || st.opacity === 0) return;
      const hidden = hiddenAbove || hiddenProp(p);
      const type = String(f.type);
      const paint = enter(f, st, around);
      if (paint.box && paint.box !== around.box) boxes.push(paint.box);
      const role = roleProp(p);
      const label = (p.accessibilityLabel ?? p['aria-label']) as string | undefined;
      const base = {
        depth,
        ...(p.testID ? { testID: String(p.testID) } : {}),
        ...(p.nativeID ? { nativeID: String(p.nativeID) } : {}),
        ...(hidden ? { hidden: true } : {}),
        ...(statesOf(p) ? { states: statesOf(p) } : {}),
        type,
      };
      const disabled =
        p.disabled === true ||
        (p.accessibilityState as Props | undefined)?.disabled === true ||
        p['aria-disabled'] === true;
      const state = (p.accessibilityState ?? {}) as Props;
      const checked =
        typeof state.checked === 'boolean'
          ? state.checked
          : typeof p['aria-checked'] === 'boolean'
            ? (p['aria-checked'] as boolean)
            : undefined;

      if (isText(type) && type !== 'RCTVirtualText') {
        // A top-level Text: one node, nested Texts are spans of it.
        const spans: DumpSpan[] = [];
        collectSpans(f, {}, spans);
        const text = collapse(spans.map((s) => s.text).join(''));
        const first = spans[0];
        const actionable = role === 'link' || role === 'button' || (role === undefined && hasPress(p, type));
        const r = role ?? (actionable ? 'button' : 'text');
        if (text && ICON_GLYPHS.test(text)) {
          const icon = runsOf(f, paint)[0]?.fg;
          add(
            {
              fiber: f,
              node: { ...base, kind: 'image', role: 'image', name: collapse(label ?? ''), text: '', interactive: false },
              look: icon ? { icon } : {},
            },
            paint,
          );
          return;
        }
        if (text || label) {
          const lines = (p.onTextLayout as { __rwaLines?: TextLine[] } | undefined)?.__rwaLines;
          const maxLines = num(p.numberOfLines);
          add({
            fiber: f,
            lines,
            box: st,
            look: {
              runs: runsOf(f, paint),
              align: alignOf(st),
              ...(lines?.length ? { lines: lines.length } : {}),
              ...(maxLines ? { maxLines } : {}),
            },
            node: {
              ...base,
              kind: actionable ? 'control' : 'text',
              role: r,
              name: collapse(label ?? (actionable ? text : '')),
              text: actionable ? '' : text,
              ...(actionable ? {} : { spans }),
              interactive: actionable,
              ...(disabled ? { disabled: true } : {}),
              style: {
                fg: first?.fg ?? toHex(st.color),
                fontSize: first?.fontSize ?? (typeof st.fontSize === 'number' ? st.fontSize : undefined),
                fontWeight: first?.fontWeight ?? weightOf(st.fontWeight),
                italic: first?.italic,
              },
            },
          }, paint);
        }
        return; // children are spans, already read
      }
      if (isInput(type)) {
        const value = String(p.value ?? p.text ?? p.defaultValue ?? '');
        const placeholder = String(p.placeholder ?? '');
        const ph = rgbaOf(p.placeholderTextColor);
        const run = runsOf({ ...f, child: null, memoizedProps: { style: st, children: collapse(value) || ' ' } }, paint)[0];
        add({
          fiber: f,
          look: {
            align: alignOf(st),
            value: p.secureTextEntry === true ? undefined : collapse(value),
            runs: [{ ...run, text: p.secureTextEntry === true ? '' : collapse(value) }],
            ...(placeholder && !value
              ? { placeholder: { text: collapse(placeholder), ...(ph ? { color: seen(over(paint.bg, ph), paint.groups) } : {}) } }
              : {}),
          },
          node: {
            ...base,
            kind: 'textbox',
            role: 'textbox',
            // label, else placeholder (Android's hint), never the value: the value is announced as the field's text
            name: collapse(label ?? placeholder),
            text: collapse(value),
            interactive: true,
            ...(disabled || p.editable === false ? { disabled: true } : {}),
            style: { fg: toHex(st.color), fontSize: typeof st.fontSize === 'number' ? st.fontSize : undefined },
          },
        }, paint);
        return;
      }
      if (isImage(type)) {
        const icon = isSvg(type) ? iconColour(f) : null;
        add({
          fiber: f,
          ...(icon ? { look: { icon: seen(over(paint.bg, icon), paint.groups) } } : {}),
          node: {
            ...base,
            kind: 'image',
            role: 'image',
            name: collapse(label ?? String(p.alt ?? '')),
            text: '',
            interactive: false,
          },
        }, paint);
        return;
      }
      if (isSwitch(type)) {
        add({
          fiber: f,
          node: {
            ...base,
            kind: 'control',
            role: 'switch',
            name: collapse(label ?? ''),
            text: '',
            interactive: true,
            ...(disabled ? { disabled: true } : {}),
            ...(typeof p.value === 'boolean' ? { checked: p.value } : {}),
          },
        }, paint);
        return;
      }
      // A View: a control when it has a control role or a press handler.
      const actionable = (role !== undefined && CONTROLS.has(role)) || (role === undefined && hasPress(p, type));
      let inside = paint;
      if (actionable && p.accessible !== false) {
        const r = role ?? 'button';
        const control = add({
          fiber: f,
          node: {
            ...base,
            kind: 'control',
            role: r,
            name: collapse(label ?? (NAMED_BY_CONTENT.has(r) ? descendantText(f) : '')),
            text: '',
            interactive: true,
            ...(disabled ? { disabled: true } : {}),
            ...(checked !== undefined ? { checked } : {}),
          },
        }, paint);
        inside = { ...paint, control };
      } else if (role === 'image') {
        add({
          fiber: f,
          node: { ...base, kind: 'image', role: 'image', name: collapse(label ?? ''), text: '', interactive: false },
        }, paint);
      } else if (label && collapse(label)) {
        // A plain view that only names something (the original's screen-reader-only label): the name is read, nothing is drawn.
        pending.push({
          fiber: f,
          look: lookFrom(paint),
          node: { ...base, kind: 'label', role: 'container', name: collapse(label), text: '', interactive: false },
        });
      }
      for (let k = f.child ?? null; k; k = k.sibling ?? null) visit(k, depth + 1, hidden, inside);
      // a painted view with nothing in it, inside a control: part of an icon drawn with views
      if (paint.box && paint.box !== around.box && !paint.box.filled && around.control) {
        around.control.marks = [...(around.control.marks ?? []), paint.box];
      }
      return;
    }
    for (let k = f.child ?? null; k; k = k.sibling ?? null) visit(k, depth, hiddenAbove, around);
  };

  visit(start, 0, false, PAGE);

  await Promise.all(
    boxes.map(async (b) => {
      b.frame = await env.frameOf(b.fiber);
    }),
  );
  const isPage = (r: Frame) => !!env.window && r.w >= env.window.w * 0.99 && r.h >= env.window.h * 0.8;
  const surfaceOf = (box: BoxInfo | undefined): NodeLook => {
    for (let b = box; b; b = b.up) {
      const r = b.frame;
      if (!r || !(r.w > 0) || !(r.h > 0)) return { surfaceUnknown: true };
      if (isPage(r)) continue;
      const half = Math.min(r.w, r.h) / 2;
      const radius = typeof b.radius === 'string' ? (Number.parseFloat(b.radius) / 100) * Math.min(r.w, r.h) : b.radius;
      return { surface: { rect: r, ...(b.bg ? { bg: b.bg } : {}), radius: Math.min(radius || 0, half), borders: b.borders } };
    }
    return {};
  };

  const framed = await Promise.all(pending.map(async (p) => ({ p, frame: await env.frameOf(p.fiber) })));
  const nodes: DumpNode[] = [];
  for (const { p, frame } of framed) {
    if (!frame || !(frame.w > 0) || !(frame.h > 0)) {
      dropped?.push({
        type: String(p.node.type),
        text: (p.node.text || p.node.name).slice(0, 30),
        reason: frame ? `empty frame ${JSON.stringify(frame)}` : `no frame; ${describeHost(p.fiber)}`,
      });
      continue;
    }
    const textRect = p.node.kind === 'text' ? textRectOf(frame, p.box ?? {}, p.lines) : undefined;
    const look: NodeLook = { ...p.look, ...surfaceOf(p.surface) };
    if (p.node.kind === 'control' && p.lines) {
      const r = textRectOf(frame, p.box ?? {}, p.lines);
      if (r) look.textRect = r;
    }
    const marks = (p.marks ?? []).filter((m) => m.frame).map((m) => ({ rect: m.frame as Frame, ...(m.bg ? { color: m.bg } : {}) }));
    if (marks.length) look.marks = marks;
    nodes.push({ ...p.node, frame, ...(textRect ? { textRect } : {}), look });
  }
  return nodes;
}

/* ---------------------------------------------------------------- host access (React Native) */

interface FabricUi {
  getBoundingClientRect?: (node: unknown, includeTransform: boolean) => number[];
  measureInWindow?: (node: unknown, cb: (x: number, y: number, w: number, h: number) => void) => void;
}

/** Reads the frame of a host fiber through its public instance: `getBoundingClientRect` (RN 0.83+) or `measureInWindow`. */
export function hostFrameOf(fiber: Fiber): Frame | Promise<Frame | null> | null {
  const sn = fiber.stateNode as
    | { canonical?: { publicInstance?: unknown } | unknown; getBoundingClientRect?: unknown }
    | null
    | undefined;
  if (!sn) return null;
  // Text hosts have no public instance (it is created lazily and stays null): measure the shadow node through the
  // Fabric UIManager instead. Same window coordinates as getBoundingClientRect of a View.
  const fabric = (globalThis as { nativeFabricUIManager?: FabricUi }).nativeFabricUIManager;
  const shadow = (sn as { node?: unknown }).node;
  const pubInst = (sn as { canonical?: { publicInstance?: unknown } }).canonical?.publicInstance;
  if (!pubInst && shadow && fabric) {
    if (typeof fabric.getBoundingClientRect === 'function') {
      const r = fabric.getBoundingClientRect(shadow, true);
      if (Array.isArray(r) && r.length >= 4) return { x: r[0], y: r[1], w: r[2], h: r[3] };
    }
    if (typeof fabric.measureInWindow === 'function') {
      return new Promise((resolve) => {
        const t = setTimeout(() => resolve(null), 1500);
        fabric.measureInWindow?.(shadow, (x: number, y: number, w: number, h: number) => {
          clearTimeout(t);
          resolve({ x, y, w, h });
        });
      });
    }
  }
  const canonical = (sn as { canonical?: { publicInstance?: unknown } }).canonical;
  const pub = (canonical && ((canonical as { publicInstance?: unknown }).publicInstance ?? canonical)) ?? sn;
  const el = pub as {
    getBoundingClientRect?: () => { x: number; y: number; width: number; height: number };
    measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
  };
  if (typeof el.getBoundingClientRect === 'function') {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }
  if (typeof el.measureInWindow === 'function') {
    return new Promise((resolve) => {
      let done = false;
      const t = setTimeout(() => {
        if (!done) resolve(null);
      }, 1500);
      el.measureInWindow?.((x, y, w, h) => {
        done = true;
        clearTimeout(t);
        resolve({ x, y, w, h });
      });
    });
  }
  return null;
}

/** Diagnostics: what a host fiber's instance looks like (keys only). */
function describeHost(f: Fiber): string {
  const sn = f.stateNode as Record<string, unknown> | null | undefined;
  if (!sn) return 'stateNode null';
  const keys = (o: unknown) => (o && typeof o === 'object' ? Object.getOwnPropertyNames(Object.getPrototypeOf(o) ?? {}).concat(Object.keys(o as object)).slice(0, 24).join(',') : String(o));
  const c = sn.canonical as Record<string, unknown> | undefined;
  return `sn[${keys(sn)}] canonical[${keys(c)}] pub[${keys(c?.publicInstance)}]`;
}

/** The host fiber behind a ref to a View. */
export function fiberOfRef(ref: unknown): Fiber | null {
  const r = ref as Record<string, unknown> | null;
  if (!r) return null;
  const f = r.__internalInstanceHandle ?? r._internalInstanceHandle ?? r._internalFiberInstanceHandleDEV;
  return f ? currentFiber(f as Fiber) : null;
}

/**
 * React keeps two copies (alternates) of a fiber; the handle a ref gives may be the stale one, whose `child`
 * pointers describe the previous render. The current one is the copy the root's `current` tree reaches.
 */
export function currentFiber(f: Fiber & { alternate?: Fiber | null; return?: Fiber | null }): Fiber {
  if (!f.alternate) return f;
  let top: (Fiber & { return?: Fiber | null }) | null | undefined = f;
  while (top?.return) top = top.return;
  const rootNode = (top?.stateNode as { current?: Fiber } | null | undefined)?.current;
  if (!rootNode) return f;
  const target = f.stateNode;
  let found: Fiber | null = null;
  const dfs = (n: Fiber | null | undefined): void => {
    for (let k = n ?? null; k && !found; k = k.sibling ?? null) {
      if (k === f || k === (f as { alternate?: Fiber }).alternate) {
        found = k;
        return;
      }
      if (k.tag === HOST_COMPONENT && k.stateNode === target) {
        found = k;
        return;
      }
      dfs(k.child);
    }
  };
  dfs(rootNode.child);
  return found ?? f;
}

export async function dumpFromFiber(
  root: Fiber,
  win: { w: number; h: number; scale: number; fontScale: number },
  rn?: string,
  env: WalkEnv = { frameOf: hostFrameOf },
): Promise<TreeDump> {
  const dropped: Array<{ type: string; text: string; reason: string }> = [];
  const nodes = await walkHostTree(root, { window: { w: win.w, h: win.h }, ...env }, dropped);
  const rf = await env.frameOf(root);
  return {
    schema: RN_TREE_SCHEMA,
    producer: { name: 'rwa-rn-tree', look: true, ...(rn ? { reactNative: rn } : {}) },
    window: win,
    root: rf ?? { x: 0, y: 0, w: win.w, h: win.h },
    nodes,
    ...(dropped.length ? { dropped } : {}),
  };
}

/* ---------------------------------------------------------------- React glue and transport */

// biome-ignore lint/suspicious/noExplicitAny: React Native modules are required lazily so this file imports under Node
declare const require: (id: string) => any;

let rootRef: unknown = null;
let textPatched = false;

/**
 * Wraps `react-native`'s `Text` so that every Text reports its laid-out lines (`onTextLayout`) to the dump, whatever the app
 * does with the prop. The callback is kept per instance and carries the last lines as a property, which the walker reads from
 * the host's props. Gate builds only (it is part of this module, which a production bundle does not contain). Idempotent;
 * returns false when this React Native does not allow replacing the export (the dump then has no `textRect`s).
 */
export function installTextLayoutPatch(): boolean {
  if (textPatched) return true;
  try {
    const React = require('react');
    const rn = require('react-native');
    const Orig = rn.Text;
    if (!Orig) return false;
    const Wrapped = (props: { onTextLayout?: (e: unknown) => void } & Record<string, unknown>) => {
      const cb = React.useMemo(() => {
        const f = ((e: { nativeEvent?: { lines?: TextLine[] } }) => {
          (f as { __rwaLines?: TextLine[] }).__rwaLines = e?.nativeEvent?.lines;
          (f as { __user?: (e: unknown) => void }).__user?.(e);
        }) as unknown as { __rwaLines?: TextLine[]; __user?: (e: unknown) => void };
        return f;
      }, []);
      cb.__user = props.onTextLayout;
      return React.createElement(Orig, { ...props, onTextLayout: cb });
    };
    (Wrapped as { displayName?: string }).displayName = 'RwaText';
    Object.defineProperty(rn, 'Text', { configurable: true, enumerable: true, get: () => Wrapped });
    textPatched = true;
    return true;
  } catch {
    return false;
  }
}

/** Dump of the app right now. Throws when `RwaTreeRoot` is not mounted. */
export async function dump(): Promise<TreeDump> {
  const fiber = fiberOfRef(rootRef);
  if (!fiber) throw new Error('rwa-rn-tree: RwaTreeRoot is not mounted (or this React Native has no host instance handle)');
  const rn = require('react-native');
  const win = rn.Dimensions.get('window');
  let version: string | undefined;
  try {
    const v = rn.Platform.constants?.reactNativeVersion;
    if (v) version = `${v.major}.${v.minor}.${v.patch}`;
  } catch {
    /* version is informational */
  }
  const d = await dumpFromFiber(
    fiber,
    { w: win.width, h: win.height, scale: win.scale, fontScale: win.fontScale },
    version,
  );
  d.producer.textLayout = textPatched;
  return d;
}

/**
 * Wrap the app's root view with this. It renders one plain `View` (no layout of its own besides `flex: 1`)
 * and, in a gate build, starts polling the collector at `endpoint` (default `http://127.0.0.1:8099`).
 */
export function RwaTreeRoot(props: { children?: unknown; endpoint?: string }): unknown {
  installTextLayoutPatch(); // before the children render, so every Text of the app is measured
  const React = require('react');
  const { View } = require('react-native');
  React.useEffect(() => {
    const stop = startPolling(props.endpoint ?? 'http://127.0.0.1:8099');
    (globalThis as { __RWA_TREE__?: unknown }).__RWA_TREE__ = { dump };
    return stop;
  }, [props.endpoint]);
  return React.createElement(
    View,
    { ref: (r: unknown) => (rootRef = r), collapsable: false, style: { flex: 1 } },
    props.children,
  );
}

/** The scrolling view with the largest frame on the screen: the main content of the page. */
export async function mainScroller(root: Fiber, frameOf: WalkEnv['frameOf']): Promise<{ view: Fiber; frame: Frame } | null> {
  const found: Fiber[] = [];
  const rec = (f: Fiber | null | undefined) => {
    for (let k = f?.child ?? null; k; k = k.sibling ?? null) {
      if (k.tag === HOST_COMPONENT && /ScrollView$/.test(String(k.type)) && !/Horizontal/.test(String(k.type))) found.push(k);
      rec(k);
    }
  };
  rec(root);
  let best: { view: Fiber; frame: Frame } | null = null;
  for (const view of found) {
    const frame = await frameOf(view);
    if (frame && (!best || frame.w * frame.h > best.frame.w * best.frame.h)) best = { view, frame };
  }
  return best;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Does what the harness asks. Throws when it cannot, so the state fails instead of being captured as something else. */
async function perform(op: { scroll?: number; scrollBy?: number; blur?: boolean }): Promise<void> {
  if (op.blur) {
    require('react-native').Keyboard.dismiss();
    await wait(400);
    return;
  }
  if (typeof op.scroll !== 'number' && typeof op.scrollBy !== 'number') throw new Error(`unknown command ${JSON.stringify(op)}`);
  const root = fiberOfRef(rootRef);
  if (!root) throw new Error('rwa-rn-tree: RwaTreeRoot is not mounted');
  const main = await mainScroller(root, hostFrameOf);
  if (!main) throw new Error('no ScrollView or list on this screen');
  const fabric = (globalThis as { nativeFabricUIManager?: { dispatchCommand?: (n: unknown, c: string, a: unknown[]) => void } })
    .nativeFabricUIManager;
  const node = (main.view.stateNode as { node?: unknown } | null)?.node;
  if (!fabric?.dispatchCommand || !node) throw new Error('this React Native cannot be told to scroll (the new architecture is needed)');
  const offset = async () => {
    const content = main.view.child ? await contentFrame(main.view) : null;
    return content ? { at: main.frame.y - content.y, max: Math.max(0, content.h - main.frame.h) } : null;
  };
  // `scrollBy` (bringing a field into view before typing) moves from where the screen is, and stops at either end as a browser does
  let target = op.scroll as number;
  if (typeof op.scrollBy === 'number') {
    const now = await offset();
    if (!now) throw new Error('cannot read the scroll offset of the main scroll view');
    target = Math.min(now.max, Math.max(0, now.at + op.scrollBy));
  }
  fabric.dispatchCommand(node, 'scrollTo', [0, target, false]);
  let at = Number.NaN;
  for (let i = 0; i < 10; i++) {
    await wait(150);
    const o = await offset();
    if (o) at = o.at;
    if (Math.abs(at - target) <= 2) return;
  }
  throw new Error(`cannot scroll to ${target}: the screen is at ${Math.round(at)}`);
}

/** The frame of the first host view inside a scrolling view: its content, moved by the scroll offset. */
async function contentFrame(view: Fiber): Promise<Frame | null> {
  let f: Fiber | null | undefined = view.child;
  while (f && f.tag !== HOST_COMPONENT) f = f.child;
  return f ? await hostFrameOf(f) : null;
}

/** Polls the collector; every `{id}` answer is a request for a dump, `{id, op}` a command (`scroll`, `blur`). Returns a stop function. */
export function startPolling(endpoint: string, intervalMs = 400): () => void {
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    try {
      const res = await fetch(`${endpoint}/request`);
      if (res.status === 200) {
        const { id, op } = (await res.json()) as { id: string; op?: { scroll?: number; scrollBy?: number; blur?: boolean } };
        let body: string;
        try {
          if (op) {
            await perform(op);
            body = JSON.stringify({ done: true });
          } else body = JSON.stringify(await dump());
        } catch (e) {
          body = JSON.stringify({ error: e instanceof Error ? e.message : String(e) });
        }
        await fetch(`${endpoint}/tree?id=${encodeURIComponent(id)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
        });
      }
    } catch {
      /* collector not running: keep polling quietly */
    }
    if (!stopped) setTimeout(tick, intervalMs);
  };
  setTimeout(tick, intervalMs);
  return () => {
    stopped = true;
  };
}
