import { type ElementTree, type ItemRole, type TextSpan, TREE_SCHEMA, type TreeItem } from '../types.js';

/**
 * Converts the dump of the in-app React Native tree source (`rwa-rn-tree`, format `rwa.rn-tree.v0`,
 * produced by packs/react-web-to-expo/snippets/rwa-rn-tree.ts) into the neutral element tree. Pure:
 * takes the parsed dump and the screen metrics; never touches a device.
 *
 * What this source can say that `uiautomator` cannot: nested Text spans with their styles, link and
 * button as different roles, font sizes and declared colours, exact (not pixel-rounded) layout frames.
 * It cannot see painted boxes, so `boxes` stays off. Fallback when the app has no module: the
 * uiautomator adapter.
 */

export const RN_TREE_DUMP_SCHEMA = 'rwa.rn-tree.v0';

export interface RnDumpSpan {
  text: string;
  fg?: string;
  fontWeight?: number;
  fontSize?: number;
  italic?: boolean;
  link?: boolean;
}

export interface RnDumpNode {
  kind: 'text' | 'control' | 'image' | 'textbox' | 'label';
  role: string;
  name: string;
  text: string;
  spans?: RnDumpSpan[];
  frame: { x: number; y: number; w: number; h: number };
  /** Bounding box of the laid-out text lines (window dp), from `onTextLayout`. */
  textRect?: { x: number; y: number; w: number; h: number };
  depth: number;
  interactive: boolean;
  disabled?: boolean;
  hidden?: boolean;
  testID?: string;
  nativeID?: string;
  type: string;
  style?: { fg?: string; bg?: string; fontSize?: number; fontWeight?: number; italic?: boolean };
  checked?: boolean;
}

export interface RnDump {
  schema: string;
  producer?: { name?: string; reactNative?: string };
  window: { w: number; h: number; scale: number; fontScale: number };
  root: { x: number; y: number; w: number; h: number };
  nodes: RnDumpNode[];
}

export interface RnTreeOptions {
  /** Pixels per dp (density / 160). */
  scale: number;
  /** Screen size in pixels. */
  screen: { w: number; h: number };
  /** System bar heights in dp. */
  statusBarDp: number;
  navBarDp: number;
  /** Where the dump's (0, 0) sits on the screen, in dp. Default 0, 0 (see `calibrateOrigin`). */
  origin?: { x: number; y: number };
}

const ROLES: ItemRole[] = [
  'text',
  'heading',
  'button',
  'link',
  'textbox',
  'checkbox',
  'switch',
  'image',
  'list',
  'listitem',
  'landmark',
  'container',
];
const asRole = (r: string): ItemRole => (ROLES.includes(r as ItemRole) ? (r as ItemRole) : 'text');

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

export function isRnDump(x: unknown): x is RnDump {
  return !!x && typeof x === 'object' && (x as { schema?: string }).schema === RN_TREE_DUMP_SCHEMA;
}

export function rnTreeToTree(dump: RnDump, o: RnTreeOptions): ElementTree {
  if (!isRnDump(dump)) throw new Error(`not an ${RN_TREE_DUMP_SCHEMA} dump`);
  const ox = o.origin?.x ?? 0;
  const oy = o.origin?.y ?? 0;
  const items: TreeItem[] = [];
  let id = 0;
  for (const n of dump.nodes) {
    const rect = { x: n.frame.x + ox, y: n.frame.y + oy, w: n.frame.w, h: n.frame.h };
    if (rect.w <= 0 || rect.h <= 0) continue;
    const role = asRole(n.role);
    // An unnamed image with exactly the frame of a control is that control's own icon or logo: no other source
    // (uiautomator, the web tree) lists it as a separate element, so it is not one here either.
    if (
      n.kind === 'image' &&
      !collapse(n.name) &&
      items.some(
        (p) =>
          p.interactive &&
          p.name &&
          Math.abs(p.rect.x - rect.x) < 0.5 &&
          Math.abs(p.rect.y - rect.y) < 0.5 &&
          Math.abs(p.rect.w - rect.w) < 0.5 &&
          Math.abs(p.rect.h - rect.h) < 0.5,
      )
    )
      continue;
    const spans: TextSpan[] | undefined = n.spans
      ?.filter((s) => s.text)
      .map((s) => ({
        text: s.text,
        ...(s.fg ? { fg: s.fg } : {}),
        fontWeight: s.fontWeight ?? 400,
        ...(s.italic ? { italic: true } : {}),
        ...(s.link ? { link: true } : {}),
      }));
    items.push({
      id: `n${id++}`,
      role,
      name: collapse(n.name),
      text: n.kind === 'text' || n.kind === 'textbox' ? collapse(n.text) : '',
      rect,
      depth: n.depth,
      interactive: n.interactive,
      ...(n.disabled ? { disabled: true } : {}),
      ...(n.hidden ? { hidden: true } : {}),
      ...(n.checked !== undefined ? { checked: n.checked } : {}),
      ...(n.style
        ? {
            style: {
              ...(n.style.fg ? { fg: n.style.fg } : {}),
              ...(n.style.fontSize !== undefined ? { fontSize: n.style.fontSize } : {}),
              ...(n.style.fontWeight !== undefined ? { fontWeight: n.style.fontWeight } : {}),
              source: 'css' as const,
            },
          }
        : {}),
      ...(spans?.length ? { spans } : {}),
      ...(n.textRect && n.textRect.w > 0 && n.textRect.h > 0
        ? { textRect: { x: n.textRect.x + ox, y: n.textRect.y + oy, w: n.textRect.w, h: n.textRect.h } }
        : {}),
      kind: n.type,
    });
  }
  // `lines` only when every text this source lists has its measured line box; otherwise the pair is measured as ink.
  const texts = items.filter((i) => i.text && !i.interactive && i.role !== 'textbox');
  const lines = texts.length > 0 && texts.every((i) => i.textRect);
  return {
    schema: TREE_SCHEMA,
    source: 'rn-tree',
    viewport: { w: o.screen.w / o.scale, h: o.screen.h / o.scale, scale: o.scale },
    contentTop: o.statusBarDp,
    contentBottom: o.screen.h / o.scale - o.navBarDp,
    items,
    capabilities: {
      boxes: false,
      headings: true,
      textStyle: true,
      roleGroups: [],
      spans: true,
      ...(lines ? { textBox: 'lines' as const } : {}),
    },
    meta: { producer: dump.producer, window: dump.window, ...(o.origin ? { origin: o.origin } : {}) },
  };
}

/**
 * Where the dump's (0, 0) is on the screen: the median offset between the frames of texts that both the
 * dump and a uiautomator tree of the same moment show (same text, within a few dp). Returns undefined when
 * fewer than `min` texts pair up. uiautomator frames are pixel-rounded, so the result is rounded to 0.5 dp.
 */
export function calibrateOrigin(
  dump: RnDump,
  uia: ElementTree,
  min = 2,
): { x: number; y: number; samples: number } | undefined {
  const key = (s: string) => collapse(s).replace(/\s+/g, '');
  const dx: number[] = [];
  const dy: number[] = [];
  const used = new Set<number>();
  for (const n of dump.nodes) {
    if (n.kind !== 'text' || !n.text) continue;
    const k = key(n.text);
    const j = uia.items.findIndex((u, i) => !used.has(i) && key(u.text || u.name) === k);
    if (j < 0) continue;
    used.add(j);
    const u = uia.items[j];
    dx.push(u.rect.x - n.frame.x);
    dy.push(u.rect.y - n.frame.y);
  }
  if (dx.length < min) return undefined;
  const med = (a: number[]) => {
    const s = [...a].sort((p, q) => p - q);
    return s[Math.floor(s.length / 2)];
  };
  const round = (v: number) => Math.round(v * 2) / 2;
  return { x: round(med(dx)), y: round(med(dy)), samples: dx.length };
}
