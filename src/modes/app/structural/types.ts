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
  /**
   * Painted borders, by side, as `<width in px> #rrggbb` (a side with no border is absent). Computed style, web driver only
   * (`capabilities.state`): the underline of the active tab and a focus ring are a border, not a colour of the text.
   */
  borders?: { t?: string; r?: string; b?: string; l?: string };
  /** `text-decoration-line` when it is not `none` (`underline`, `line-through`). Web driver only. */
  decoration?: string;
  /** Computed opacity when below 1. Web driver only. */
  opacity?: number;
}

/** State a user sees or an assistive technology announces, as the page declares it (web driver, `capabilities.state`). */
export interface ItemStates {
  checked?: boolean;
  selected?: boolean;
  /** `aria-current` value (`page`, `true`, `step`...) when it is not `false`. */
  current?: string;
  expanded?: boolean;
  pressed?: boolean;
  /** `disabled` or `aria-disabled="true"`. */
  disabled?: boolean;
}

/** One run of a text with its own style: the `<strong>` inside a paragraph, a nested React Native `<Text>`. */
export interface TextSpan {
  text: string;
  /** Declared text colour `#rrggbb` (CSS computed colour, React Native style), not sampled from pixels. */
  fg?: string;
  fontWeight?: number;
  italic?: boolean;
  /** An inline link inside the text (not a separate control). */
  link?: boolean;
}

export interface TreeItem {
  /** Stable id inside one tree (`n0`, `n1`, ...), in reading order. */
  id: string;
  role: ItemRole;
  /** Accessible name (aria-label, label text, button text). Empty when none. */
  name: string;
  /** Visible text this element draws itself (not its children's). */
  text: string;
  /**
   * What a person reads on a control or heading: the text of its whole subtree, whatever its accessible name says
   * (`aria-label="global-feed"` on a link that reads "Global Feed"). Web driver only (`capabilities.state`).
   */
  shown?: string;
  rect: Rect;
  /** Bounding box of the drawn ink (text only), measured from the screenshot. Set by `inkRects`. */
  ink?: Rect;
  /** Bounding box of the text's line boxes as the layout engine placed them (see `capabilities.textBox`). */
  textRect?: Rect;
  depth: number;
  interactive: boolean;
  disabled?: boolean;
  /** Inside an aria-hidden subtree: drawn, but not part of the accessibility tree. */
  hidden?: boolean;
  /**
   * Text or a control that the page draws so that no user can see it (screen-reader-only: clip, 1 px box, font-size 0,
   * moved off screen) but assistive technology reads. It is not visible text: the comparator leaves it out of the text
   * and control lists and checks it only against the accessibility labels of the other side.
   */
  visuallyHidden?: boolean;
  style?: ItemStyle;
  /**
   * The styled runs of this text, in order (inline elements on the web, nested `<Text>` in React Native).
   * Only sources that can express spans fill it (`capabilities.spans`).
   */
  spans?: TextSpan[];
  /** Id of the item whose `spans` already contain this inline element; the comparator drops it when both sides have spans. */
  spanOf?: string;
  /**
   * A text the page does not draw as one element but as one inline formatting context: sibling inline elements
   * (`<strong>`, `<span>`) under a block that has no text of its own. The driver adds it as one text with `spans`
   * (what a nested React Native `<Text>` is) and marks the siblings `spanOf` it. A source without spans cannot express it:
   * the comparator then drops this item and compares the siblings as before.
   */
  inlineRun?: boolean;
  /** Native widget class or DOM tag, for fix hints only. */
  kind?: string;
  /** Accessibility hint (iOS `accessibilityHint`, web `aria-description`). Only the a11y comparator reads it. */
  hint?: string;
  /** Selected / checked state when the source reports it. Only the a11y comparator reads it. */
  selected?: boolean;
  checked?: boolean;
  /** Declared state of the element (web driver). Compared between two web trees by the structural check. */
  states?: ItemStates;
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
  /**
   * What this source can observe. Absent = everything. The comparator skips a check when either
   * side cannot observe it: uiautomator, for example, cannot see painted boxes or font sizes.
   */
  capabilities?: {
    boxes?: boolean;
    headings?: boolean;
    textStyle?: boolean;
    /**
     * Groups of roles this source cannot tell apart (Android uiautomator: `[['button', 'link']]`). The
     * comparator judges roles at the coarsest precision both sides can express (`roles.ts`).
     */
    roleGroups?: ItemRole[][];
    /**
     * false = nested text spans are one node (Android uiautomator). Absent or true = the source reports `spans`
     * where a text has inline styled parts, and the comparator then compares span styles and folds inline items.
     */
    spans?: boolean;
    /** false = `role` is a placeholder (the Maestro iOS hierarchy has no roles or traits). */
    roles?: boolean;
    /** false = `interactive` is unknown (no clickable flag), so hit-target checks are skipped. */
    interactivity?: boolean;
    /** false = the source cannot report hints. */
    hints?: boolean;
    /**
     * What the source can say about where a text is. `lines` = every text item carries `textRect`, the bounding box of its
     * laid-out line boxes (web: range rects of its own text, widened to the CSS line height; React Native: `onTextLayout`
     * lines), so padding, container stretch and child controls do not count. When BOTH sides declare `lines` the comparator
     * measures texts with `textRect` and declared colours and reads no screenshot for text. Absent (`uiautomator`: pixel-rounded
     * layout frames): both sides are measured as drawn ink on the screenshot (`textBoxMode` in sample.ts).
     */
    textBox?: 'lines';
    /**
     * true = the web driver that also reports `shown` text, `states`, borders, text decoration and opacity. Two web trees
     * that both say so are compared on those too (`sameBrowser` in compare.ts); a capture made by an older driver has none
     * of them and is judged as before.
     */
    state?: boolean;
  };
  meta?: Record<string, unknown>;
}
