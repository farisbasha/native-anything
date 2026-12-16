import { type ElementTree, type ItemRole, TREE_SCHEMA, type TreeItem } from '../types.js';

/**
 * Converts `adb shell uiautomator dump` XML into the neutral element tree. Pure: takes the XML
 * text, the screen metrics and the system bar sizes; never touches a device.
 *
 * What the dump can and cannot say: it has text, content-desc, class, clickable and bounds. It
 * has no colours, font sizes or headings, and it cannot tell a painted box from an empty view.
 * The tree therefore declares `capabilities` so the comparator skips what this source cannot see.
 */

export interface UiautomatorOptions {
  /** Pixels per dp (density / 160). */
  scale: number;
  /** Screen size in pixels. */
  screen: { w: number; h: number };
  /** System bar heights in dp. */
  statusBarDp: number;
  navBarDp: number;
  /** Only nodes of this package are read (the app under test). */
  packageName?: string;
}

interface RawNode {
  cls: string;
  text: string;
  desc: string;
  pkg: string;
  clickable: boolean;
  enabled: boolean;
  visible: boolean;
  bounds: [number, number, number, number];
  children: RawNode[];
}

const ATTR = /([\w:-]+)="([^"]*)"/g;
const unescapeXml = (s: string) =>
  s
    .replace(/&#10;/g, '\n')
    .replace(/&#13;/g, '\r')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n: string) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

export function parseUiautomatorXml(xml: string): RawNode[] {
  const roots: RawNode[] = [];
  const stack: RawNode[] = [];
  const tagRe = /<(\/?)node\b([^>]*?)(\/?)>/g;
  let m = tagRe.exec(xml);
  while (m) {
    const [, closing, attrs, selfClose] = m;
    if (closing) {
      stack.pop();
    } else {
      const a: Record<string, string> = {};
      for (const [, k, v] of attrs.matchAll(ATTR)) a[k] = unescapeXml(v);
      const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds ?? '');
      const node: RawNode = {
        cls: a.class ?? '',
        text: a.text ?? '',
        desc: a['content-desc'] ?? '',
        pkg: a.package ?? '',
        clickable: a.clickable === 'true',
        enabled: a.enabled !== 'false',
        visible: a['visible-to-user'] !== 'false',
        bounds: b ? [Number(b[1]), Number(b[2]), Number(b[3]), Number(b[4])] : [0, 0, 0, 0],
        children: [],
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else roots.push(node);
      if (!selfClose) stack.push(node);
    }
    m = tagRe.exec(xml);
  }
  return roots;
}

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

function descendantText(n: RawNode): string {
  const parts: string[] = [];
  const rec = (x: RawNode) => {
    const t = collapse(x.text || x.desc);
    if (t) parts.push(t);
    else for (const c of x.children) rec(c);
  };
  for (const c of n.children) rec(c);
  return parts.join(' ');
}

function roleOf(n: RawNode): ItemRole | null {
  const cls = n.cls;
  if (/EditText$/.test(cls)) return 'textbox';
  if (/(CheckBox|RadioButton)$/.test(cls)) return 'checkbox';
  if (/Switch$/.test(cls)) return 'switch';
  if (/ImageView$|ImageButton$/.test(cls) && !n.clickable) return 'image';
  if (/Button$/.test(cls) || n.clickable) return 'button';
  // React Native draws a Text with accessibilityRole="header" as a plain android.view.View that still carries `text`.
  if (n.text) return 'text';
  if (/TextView$/.test(cls) && n.desc) return 'text';
  return null;
}

export function uiautomatorToTree(xml: string, o: UiautomatorOptions): ElementTree {
  const items: TreeItem[] = [];
  let id = 0;
  const walk = (n: RawNode, depth: number) => {
    if (o.packageName && n.pkg && n.pkg !== o.packageName) return;
    const [l, t, r, b] = n.bounds;
    const rect = { x: l / o.scale, y: t / o.scale, w: (r - l) / o.scale, h: (b - t) / o.scale };
    const role = roleOf(n);
    if (n.visible && role && rect.w > 0 && rect.h > 0) {
      const own = collapse(n.text);
      const name = collapse(n.desc) || own || (role === 'button' ? descendantText(n) : '');
      const interactive = role === 'button' || role === 'textbox' || role === 'checkbox' || role === 'switch';
      if (interactive || own || name || role === 'image') {
        items.push({
          id: `n${id++}`,
          role,
          name,
          text: role === 'text' || role === 'textbox' ? own || name : '',
          rect,
          depth,
          interactive,
          ...(n.enabled ? {} : { disabled: true }),
          kind: n.cls.split('.').pop(),
        });
      }
    }
    for (const c of n.children) walk(c, depth + 1);
  };
  for (const root of parseUiautomatorXml(xml)) walk(root, 0);
  const w = o.screen.w / o.scale;
  const h = o.screen.h / o.scale;
  return {
    schema: TREE_SCHEMA,
    source: 'android-uiautomator',
    viewport: { w, h, scale: o.scale },
    contentTop: o.statusBarDp,
    contentBottom: h - o.navBarDp,
    items,
    // uiautomator has no link role: a link is a clickable view, which roleOf() reads as a button.
    capabilities: {
      boxes: false,
      headings: false,
      textStyle: false,
      roleGroups: [['button', 'link']],
      spans: false,
    },
  };
}
