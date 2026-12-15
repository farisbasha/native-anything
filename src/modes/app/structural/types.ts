/**
 * Neutral element tree used by the structural comparator. Every driver (headless Chrome, Android
 * uiautomator, later iOS) converts what it sees into this shape, so the comparator never knows
 * which platform produced a tree. Units are CSS px on the web and dp on Android: the same
 * number on a phone-sized viewport.
 */
export const TREE_SCHEMA = 'rwa.element-tree.v0';

export type ItemRole =
  | 'text'
  | 'heading'
  | 'button'
  | 'link'
  | 'textbox'
  | 'checkbox'
  | 'switch'
  | 'image'
  | 'list'
  | 'listitem'
  | 'landmark'
  | 'container';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ItemStyle {
  /** Text colour as `#rrggbb`. */
  fg?: string;
  /** Background of the nearest opaque box behind the item, `#rrggbb`. */
  bg?: string;
  fontSize?: number;
  fontWeight?: number;
  radius?: number;
  /** Where the colours came from: `css` (computed style) or `pixels` (sampled from the screenshot). */
  source?: 'css' | 'pixels';
}

export interface TreeItem {
  /** Stable id inside one tree (`n0`, `n1`, ...), in reading order. */
  id: string;
  role: ItemRole;
  /** Accessible name (aria-label, label text, button text). Empty when none. */
  name: string;
  /** Visible text this element draws itself (not its children's). */
  text: string;
  rect: Rect;
  depth: number;
  interactive: boolean;
  disabled?: boolean;
  style?: ItemStyle;
  /** Native widget class or DOM tag, for fix hints only. */
  kind?: string;
}

export interface ElementTree {
  schema: typeof TREE_SCHEMA;
  /** `web`, `android-uiautomator`, ... */
  source: string;
  /** Visible area the items live in (dp / CSS px). */
  viewport: { w: number; h: number; scale: number };
  /** Items above this y are system chrome (status bar) and are ignored. */
  contentTop: number;
  /** Items below this y are system chrome (navigation bar) and are ignored. */
  contentBottom: number;
  items: TreeItem[];
  meta?: Record<string, unknown>;
}
