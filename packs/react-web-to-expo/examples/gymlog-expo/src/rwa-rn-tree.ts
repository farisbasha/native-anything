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
}

export interface TreeDump {
  schema: typeof RN_TREE_SCHEMA;
  /** Free-form producer info (react-native version when known). */
  producer: { name: 'rwa-rn-tree'; reactNative?: string; textLayout?: boolean };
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
const isImage = (t: unknown) => typeof t === 'string' && /ImageView|Image$/.test(t);
const isSwitch = (t: unknown) => typeof t === 'string' && /Switch/.test(t);

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Pressable / Touchable / Text onPress all set these on the host node. */
const hasPress = (p: Props, type?: unknown) =>
  // A ScrollView registers responder handlers too, but it is a container, never a control.
  !/ScrollView|RCTSafeAreaView|ModalHostView/.test(String(type)) &&
  (typeof p.onClick === 'function' || typeof p.onResponderGrant === 'function');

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

/* ---------------------------------------------------------------- the walk */

interface Pending {
  node: Omit<DumpNode, 'frame'>;
  fiber: Fiber;
  /** The Text's measured lines (dp, relative to its content box) and its padding and border, for `textRectOf`. */
  lines?: TextLine[];
  box?: Props;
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

  const visit = (f: Fiber, depth: number, hiddenAbove: boolean): void => {
    if (f.tag === HOST_COMPONENT) {
      const p = (f.memoizedProps ?? {}) as Props;
      const st = flattenStyle(p.style);
      if (st.display === 'none' || st.opacity === 0) return;
      const hidden = hiddenAbove || hiddenProp(p);
      const type = String(f.type);
      const role = roleProp(p);
      const label = (p.accessibilityLabel ?? p['aria-label']) as string | undefined;
      const base = {
        depth,
        ...(p.testID ? { testID: String(p.testID) } : {}),
        ...(p.nativeID ? { nativeID: String(p.nativeID) } : {}),
        ...(hidden ? { hidden: true } : {}),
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
        if (text || label) {
          const lines = (p.onTextLayout as { __rwaLines?: TextLine[] } | undefined)?.__rwaLines;
          pending.push({
            fiber: f,
            lines,
            box: st,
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
          });
        }
        return; // children are spans, already read
      }
      if (isInput(type)) {
        const value = String(p.value ?? p.text ?? p.defaultValue ?? '');
        const placeholder = String(p.placeholder ?? '');
        pending.push({
          fiber: f,
          node: {
            ...base,
            kind: 'textbox',
            role: 'textbox',
            name: collapse(label ?? (placeholder || value)),
            text: collapse(value),
            interactive: true,
            ...(disabled || p.editable === false ? { disabled: true } : {}),
            style: { fg: toHex(st.color), fontSize: typeof st.fontSize === 'number' ? st.fontSize : undefined },
          },
        });
        return;
      }
      if (isImage(type)) {
        pending.push({
          fiber: f,
          node: {
            ...base,
            kind: 'image',
            role: 'image',
            name: collapse(label ?? String(p.alt ?? '')),
            text: '',
            interactive: false,
          },
        });
        return;
      }
      if (isSwitch(type)) {
        pending.push({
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
        });
        return;
      }
      // A View: a control when it has a control role or a press handler.
      const actionable = (role !== undefined && CONTROLS.has(role)) || (role === undefined && hasPress(p, type));
      if (actionable && p.accessible !== false) {
        const r = role ?? 'button';
        pending.push({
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
        });
      } else if (role === 'image') {
        pending.push({
          fiber: f,
          node: { ...base, kind: 'image', role: 'image', name: collapse(label ?? ''), text: '', interactive: false },
        });
      } else if (label && collapse(label)) {
        // A plain view that only names something (the original's screen-reader-only label): the name is read, nothing is drawn.
        pending.push({
          fiber: f,
          node: { ...base, kind: 'label', role: 'container', name: collapse(label), text: '', interactive: false },
        });
      }
      for (let k = f.child ?? null; k; k = k.sibling ?? null) visit(k, depth + 1, hidden);
      return;
    }
    for (let k = f.child ?? null; k; k = k.sibling ?? null) visit(k, depth, hiddenAbove);
  };

  visit(start, 0, false);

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
    nodes.push({ ...p.node, frame, ...(textRect ? { textRect } : {}) });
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
  const nodes = await walkHostTree(root, env, dropped);
  const rf = await env.frameOf(root);
  return {
    schema: RN_TREE_SCHEMA,
    producer: { name: 'rwa-rn-tree', ...(rn ? { reactNative: rn } : {}) },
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

/** Polls the collector; every `{id}` answer is a request for a dump. Returns a stop function. */
export function startPolling(endpoint: string, intervalMs = 400): () => void {
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    try {
      const res = await fetch(`${endpoint}/request`);
      if (res.status === 200) {
        const { id } = (await res.json()) as { id: string };
        let body: string;
        try {
          body = JSON.stringify(await dump());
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
