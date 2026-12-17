import type { ElementTree, ItemLook, LookRun, LookSurface, Rect, TreeItem } from './types.js';

/**
 * The declared look: what the source code of the original and of the port ask their platform to draw. Geometry and the text key
 * say where something is; a wrong weight, colour, border or placeholder, a lost `uppercase` or a missing label on a button moves
 * nothing and was not seen. Both trees carry the declared values (`capabilities.look`), so nothing here is measured from
 * pixels and the limits are small: they absorb rounding, not differences of the renderers.
 *
 * Runs only for a web original against a native port. Two web trees from one browser have their own checks (`sameBrowser`).
 */

/** Declared values: what rounding or a colour space conversion can move. Not derived from noise: a declared value has none. */
export const LOOK_LIMITS = {
  /** dE (CIE76) between two declared colours, after alpha and opacity. 2.3 is a just-noticeable difference. */
  color: 3,
  /** Font size: the larger of 0.5 dp and 2 %. */
  fontSizeDp: 0.5,
  fontSize: 0.02,
  letterSpacing: 0.3,
  radius: 2,
  borderWidth: 0.5,
} as const;

export interface LookNode {
  item: TreeItem;
  /** Items of one visual row that were joined into this text, in order. */
  parts?: TreeItem[];
  label: string;
  rect: Rect;
}
export interface LookFinding {
  kind: 'style' | 'color' | 'background' | 'state' | 'text' | 'type-scale' | 'position' | 'size' | 'missing';
  message: string;
  hint: string;
  value?: number;
  tolerance?: number;
}

/** Compare the look only when both sides carry it, and never between two web trees. */
export const looksComparable = (a: ElementTree, b: ElementTree): boolean =>
  a.source !== b.source && !!a.capabilities?.look && !!b.capabilities?.look;

const q = (s: string) => `"${s.length > 40 ? `${s.slice(0, 37)}...` : s}"`;
const compact = (s: string) =>
  s.normalize('NFKC').replace(/\s|\u200b|\u200c|\u200d|\u2060|\ufeff|\ufe0e|\ufe0f/g, '');

interface Char {
  ch: string;
  run: LookRun;
}
/** Every drawn character (no white space) with its run. */
function chars(n: LookNode): Char[] {
  const out: Char[] = [];
  for (const item of n.parts ?? [n.item])
    for (const run of item.look?.runs ?? []) for (const ch of compact(run.text)) out.push({ ch, run });
  return out;
}

type Rule = {
  kind: LookFinding['kind'];
  /** What differs, or undefined. `a` is the original. */
  of(
    a: LookRun,
    b: LookRun,
    dE: (x: string, y: string) => number,
  ): { says: string; hint: string } | undefined;
};
const off = (x: number | undefined, y: number | undefined, limit: number) =>
  Math.abs((x ?? 0) - (y ?? 0)) > limit;
const RULES: Rule[] = [
  {
    kind: 'style',
    of: (a, b) =>
      (a.fontWeight ?? 400) === (b.fontWeight ?? 400)
        ? undefined
        : {
            says: `weight ${b.fontWeight ?? 400} in the port, ${a.fontWeight ?? 400} in the original`,
            hint: `Use fontWeight: '${a.fontWeight ?? 400}'.`,
          },
  },
  {
    kind: 'type-scale',
    of: (a, b) =>
      a.fontSize &&
      b.fontSize &&
      off(a.fontSize, b.fontSize, Math.max(LOOK_LIMITS.fontSizeDp, a.fontSize * LOOK_LIMITS.fontSize))
        ? {
            says: `font size ${b.fontSize} in the port, ${a.fontSize} in the original`,
            hint: `Use fontSize: ${a.fontSize}.`,
          }
        : undefined,
  },
  {
    kind: 'color',
    of: (a, b, dE) =>
      a.fg && b.fg && dE(a.fg, b.fg) > LOOK_LIMITS.color
        ? {
            says: `text colour ${b.fg} in the port, ${a.fg} in the original (dE ${Math.round(dE(a.fg, b.fg))})`,
            hint: `Use color: '${a.fg}' (a Text without a colour is black in React Native, and colour is inherited from a parent Text only).`,
          }
        : undefined,
  },
  {
    kind: 'background',
    of: (a, b, dE) =>
      !a.bg === !b.bg && (!a.bg || dE(a.bg, b.bg as string) <= LOOK_LIMITS.color)
        ? undefined
        : {
            says: `on ${b.bg ?? 'no background of its own'} in the port, ${a.bg ?? 'no background of its own'} in the original`,
            hint: a.bg
              ? `Give that nested <Text> backgroundColor: '${a.bg}'.`
              : 'Remove the background of that nested <Text>.',
          },
  },
  {
    kind: 'style',
    of: (a, b) =>
      !!a.italic === !!b.italic
        ? undefined
        : {
            says: `${b.italic ? 'italic' : 'upright'} in the port, ${a.italic ? 'italic' : 'upright'} in the original`,
            hint: `Use fontStyle: '${a.italic ? 'italic' : 'normal'}'.`,
          },
  },
  {
    kind: 'style',
    of: (a, b) =>
      (a.decoration ?? '') === (b.decoration ?? '')
        ? undefined
        : {
            says: `decoration ${b.decoration ?? 'none'} in the port, ${a.decoration ?? 'none'} in the original`,
            hint: `Use textDecorationLine: '${a.decoration ?? 'none'}'.`,
          },
  },
  {
    kind: 'style',
    of: (a, b) =>
      (a.transform ?? '') === (b.transform ?? '')
        ? undefined
        : {
            says: `textTransform ${b.transform ?? 'none'} in the port, ${a.transform ?? 'none'} in the original`,
            hint: `Use textTransform: '${a.transform ?? 'none'}'.`,
          },
  },
  {
    kind: 'style',
    of: (a, b) =>
      off(a.spacing, b.spacing, LOOK_LIMITS.letterSpacing)
        ? {
            says: `letter spacing ${round(b.spacing)} in the port, ${round(a.spacing)} in the original`,
            hint: `Use letterSpacing: ${round(a.spacing)}.`,
          }
        : undefined,
  },
];
function round(x: number | undefined): number {
  return Math.round((x ?? 0) * 100) / 100;
}

/** Declared style of two texts that read the same, character by character; one finding per rule and differing stretch. */
export function runFindings(
  r: LookNode,
  c: LookNode,
  dE: (a: string, b: string) => number,
  where = '',
): LookFinding[] {
  const a = chars(r);
  const b = chars(c);
  if (!a.length || a.map((x) => x.ch).join('') !== b.map((x) => x.ch).join('')) return []; // other words: already a `text` finding
  const out: LookFinding[] = [];
  for (const rule of RULES) {
    let i = 0;
    let said = 0;
    while (i < a.length && said < 3) {
      const d = rule.of(a[i].run, b[i].run, dE);
      if (!d) {
        i++;
        continue;
      }
      let j = i + 1;
      while (j < a.length && rule.of(a[j].run, b[j].run, dE)?.says === d.says) j++;
      const part = a
        .slice(i, j)
        .map((x) => x.ch)
        .join('');
      out.push({
        kind: rule.kind,
        message: `${j - i === a.length ? q(r.label) : `${q(part)} in ${q(r.label)}`}${where}: ${d.says}`,
        hint: d.hint,
      });
      said++;
      i = j;
    }
  }
  const la = r.item.look;
  const lb = c.item.look;
  if (la?.align && lb?.align && la.align !== lb.align && ((la.lines ?? 1) > 1 || (lb.lines ?? 1) > 1))
    out.push({
      kind: 'style',
      message: `${q(r.label)}${where}: lines aligned ${lb.align} in the port, ${la.align} in the original`,
      hint: `Use textAlign: '${la.align}'.`,
    });
  return out;
}

/** What a field shows: its value, else its placeholder, with the colour it is drawn in. */
function shown(l: ItemLook): { text: string; color?: string; hint: boolean } {
  if (l.value || !l.placeholder) return { text: l.value ?? '', color: l.runs?.[0]?.fg, hint: false };
  return { text: l.placeholder.text, color: l.placeholder.color, hint: true };
}

function fieldFindings(r: LookNode, c: LookNode, dE: (a: string, b: string) => number): LookFinding[] {
  const a = r.item.look;
  const b = c.item.look;
  if (!a || !b || (a.value === undefined && !a.placeholder)) return [];
  const out: LookFinding[] = [];
  const x = shown(a);
  const y = shown(b);
  const name = `field ${q(r.label)}`;
  if (compact(x.text) !== compact(y.text)) {
    out.push({
      kind: 'text',
      message: `${name} shows ${y.text ? q(y.text) : 'nothing'} in the port, ${x.text ? q(x.text) : 'nothing'} in the original`,
      hint: x.hint ? `Use placeholder=${q(x.text)}.` : `The field shows its value ${q(x.text)}.`,
    });
  } else if (x.text && x.color) {
    if (!y.color)
      out.push({
        kind: 'color',
        message: `${name}: the port declares no placeholder colour, so the platform's grey is drawn; ${x.color} in the original`,
        hint: `Use placeholderTextColor="${x.color}".`,
      });
    else if (dE(x.color, y.color) > LOOK_LIMITS.color)
      out.push({
        kind: 'color',
        message: `${name}: ${x.hint ? 'placeholder' : 'text'} colour ${y.color} in the port, ${x.color} in the original (dE ${Math.round(dE(x.color, y.color))})`,
        hint: x.hint ? `Use placeholderTextColor="${x.color}".` : `Use color: '${x.color}'.`,
      });
  }
  const fa = a.runs?.[0];
  const fb = b.runs?.[0];
  if (fa && fb && x.text) {
    // the style of what is typed or shown, without its colour (judged above)
    const same = (f: LookRun): LookRun => ({ ...f, text: 'x', fg: undefined, bg: undefined });
    const as = (n: LookNode, f: LookRun): LookNode => ({
      ...n,
      parts: undefined,
      item: { ...n.item, look: { runs: [same(f)] } },
    });
    out.push(...runFindings(as(r, fa), as(c, fb), dE));
  }
  if (x.text && a.align && b.align && a.align !== b.align)
    out.push({
      kind: 'style',
      message: `${name}: text aligned ${b.align} in the port, ${a.align} in the original`,
      hint: `Use textAlign: '${a.align}'.`,
    });
  return out;
}

const SIDES = [
  ['t', 'top'],
  ['r', 'right'],
  ['b', 'bottom'],
  ['l', 'left'],
] as const;

export interface SurfaceContext {
  dE: (a: string, b: string) => number;
  position: number;
  boxSize: number;
  sizeSlack: number;
  /** Top of the content area and its visible height, per side. */
  top: { ref: number; cand: number };
  limit: number;
  /** Surfaces of the original already judged: one finding per surface, not one per item on it. */
  seen: Set<string>;
}

const anchor = (a0: number, a1: number, b0: number, b1: number) =>
  Math.min(Math.abs(a0 - b0), Math.abs((a0 + a1) / 2 - (b0 + b1) / 2), Math.abs(a1 - b1));

/** The painted box an item sits on: there or not, its colour, corners, edges and frame. */
export function surfaceFindings(r: LookNode, c: LookNode, x: SurfaceContext): LookFinding[] {
  const la = r.item.look;
  const lb = c.item.look;
  if (!la || !lb || la.native || lb.surfaceUnknown || la.surfaceUnknown) return [];
  const a = la.surface;
  const b = lb.surface;
  const out: LookFinding[] = [];
  const on = `the box behind ${q(r.label)}`;
  const known = (s?: string): s is string => !!s && s !== 'image';
  const behind = () => {
    // no box on either side, or only on one: the colour the item is drawn on
    if (known(la.bg) && known(lb.bg) && x.dE(la.bg, lb.bg) > LOOK_LIMITS.color) {
      const key = `bg ${la.bg} ${lb.bg}`;
      if (x.seen.has(key)) return;
      x.seen.add(key);
      out.push({
        kind: 'background',
        message: `${q(r.label)} is on ${lb.bg} in the port, on ${la.bg} in the original (dE ${Math.round(x.dE(la.bg, lb.bg))})`,
        hint: `Use backgroundColor: '${la.bg}' on the view behind it.`,
      });
    }
  };
  if (!a && !b) {
    behind();
    return out;
  }
  const keyOf = (s: LookSurface) =>
    `box ${Math.round(s.rect.x)} ${Math.round(s.rect.y)} ${Math.round(s.rect.w)} ${Math.round(s.rect.h)}`;
  const key = a ? keyOf(a) : `extra ${keyOf(b as LookSurface)}`;
  if (x.seen.has(key)) return out;
  x.seen.add(key);
  if (!a || !b) {
    const s = (a ?? b) as LookSurface;
    const edges = Object.keys(s.borders).length ? ' with a border' : '';
    out.push({
      kind: 'background',
      message: a
        ? `${on} (${Math.round(s.rect.w)}x${Math.round(s.rect.h)} dp, ${s.bg ?? 'no colour'}${edges}) is not painted in the port`
        : `${on} (${Math.round(s.rect.w)}x${Math.round(s.rect.h)} dp, ${s.bg ?? 'no colour'}${edges}) is painted in the port only`,
      hint: a
        ? `Give the view around it${known(s.bg) ? ` backgroundColor: '${s.bg}'` : ' the original background'}, its border and borderRadius: ${round(s.radius)}.`
        : 'The original paints nothing there: remove the background or border.',
    });
    return out;
  }
  if (known(a.bg) && known(b.bg) && x.dE(a.bg, b.bg) > LOOK_LIMITS.color)
    out.push({
      kind: 'background',
      message: `${on} is ${b.bg} in the port, ${a.bg} in the original (dE ${Math.round(x.dE(a.bg, b.bg))})`,
      hint: `Use backgroundColor: '${a.bg}'.`,
    });
  // What is drawn: a corner larger than half the shorter side is a pill or circle on both platforms (Tailwind's rounded-full is
  // 33554400 px, a port writes 9999).
  const drawn = (s: LookSurface) => Math.min(s.radius, Math.min(s.rect.w, s.rect.h) / 2);
  if (Math.abs(drawn(a) - drawn(b)) > LOOK_LIMITS.radius)
    out.push({
      kind: 'style',
      message: `${on} has corners of ${round(drawn(b))} dp in the port, ${round(drawn(a))} dp in the original`,
      hint: `Use borderRadius: ${round(drawn(a))}.`,
    });
  const edges = SIDES.filter(([k]) => {
    const p = a.borders[k];
    const n = b.borders[k];
    if (!p && !n) return false;
    return (
      !p || !n || Math.abs(p[0] - n[0]) > LOOK_LIMITS.borderWidth || x.dE(p[1], n[1]) > LOOK_LIMITS.color
    );
  });
  if (edges.length) {
    const say = (s: LookSurface) =>
      edges
        .map(([k]) => (s.borders[k] ? `${s.borders[k][0]} dp ${s.borders[k][1]}` : 'none'))
        .filter((v, i, l) => l.indexOf(v) === i)
        .join(', ');
    out.push({
      kind: 'style',
      message: `${on}: ${edges.length === 4 ? 'border' : `${edges.map(([, n]) => n).join(' and ')} border`} is ${say(b)} in the port, ${say(a)} in the original`,
      hint: 'Give the view the same borderWidth and borderColor on each side.',
    });
  }
  const p = { ...a.rect, y: a.rect.y - x.top.ref };
  const n = { ...b.rect, y: b.rect.y - x.top.cand };
  // a box that reaches past the visible part is judged by the edges that are visible: what is below the fold is not compared
  const cut = p.y + p.h > x.limit - 1 || n.y + n.h > x.limit - 1;
  const move = Math.hypot(
    anchor(p.x, p.x + p.w, n.x, n.x + n.w),
    cut ? Math.abs(p.y - n.y) : anchor(p.y, p.y + p.h, n.y, n.y + n.h),
  );
  if (move > x.position)
    out.push({
      kind: 'position',
      message: `${on} is at (${Math.round(n.x)}, ${Math.round(n.y)}) in the port, (${Math.round(p.x)}, ${Math.round(p.y)}) in the original`,
      hint: 'Check margin, padding and gap of the views around it.',
      value: move,
      tolerance: x.position,
    });
  const wide = Math.abs(n.w - p.w) > x.boxSize * p.w + x.sizeSlack;
  const tall = !cut && Math.abs(n.h - p.h) > x.boxSize * p.h + x.sizeSlack;
  if (wide || tall)
    out.push({
      kind: 'size',
      message: `${on} is ${Math.round(n.w)}x${Math.round(n.h)} dp in the port, ${Math.round(p.w)}x${Math.round(p.h)} dp in the original`,
      hint: 'Check its padding, width and what is inside it.',
    });
  return out;
}

const STATES = ['checked', 'selected', 'disabled', 'expanded'] as const;

/** Everything declared about one matched pair except the texts on a control (`compare.ts` pairs those first). */
export function lookFindings(
  r: LookNode,
  c: LookNode,
  x: SurfaceContext,
  kind: 'text' | 'control' | 'image' | 'box',
): LookFinding[] {
  const out: LookFinding[] = [];
  if (kind === 'text') out.push(...runFindings(r, c, x.dE));
  if (kind === 'control') {
    if (r.item.role === 'textbox') out.push(...fieldFindings(r, c, x.dE));
    // A toggle button (`aria-pressed`) has no native "pressed": React Native says it with selected, or checked on a toggle. A pressed
    // original asks for one of the two; an unpressed one for neither.
    const pressed = r.item.states?.pressed;
    if (pressed !== undefined) {
      const on = !!(c.item.states?.selected || c.item.states?.checked);
      if (on !== pressed)
        out.push({
          kind: 'state',
          message: `${r.item.role} ${q(r.label)} is ${pressed ? '' : 'not '}pressed in the original, ${on ? '' : 'not '}selected or checked in the port`,
          hint: `Set accessibilityState={{ selected: ${pressed} }}.`,
        });
    }
    for (const s of STATES) {
      if (pressed !== undefined && (s === 'selected' || s === 'checked')) continue;
      const a = !!r.item.states?.[s];
      const b = !!c.item.states?.[s];
      if (a !== b)
        out.push({
          kind: 'state',
          message: `${r.item.role} ${q(r.label)} is ${a ? '' : 'not '}${s} in the original, ${b ? '' : 'not '}${s} in the port`,
          hint: `Set accessibilityState={{ ${s}: ${a} }}${s === 'disabled' ? ' and disabled' : ''}.`,
        });
    }
  }
  const ia = r.item.look?.icon;
  const ib = c.item.look?.icon;
  if (kind === 'image' && ia && ib && x.dE(ia, ib) > LOOK_LIMITS.color)
    out.push({
      kind: 'color',
      message: `icon ${q(r.label)} is ${ib} in the port, ${ia} in the original (dE ${Math.round(x.dE(ia, ib))})`,
      hint: `Give the icon color="${ia}".`,
    });
  out.push(...surfaceFindings(r, c, x));
  return out;
}
