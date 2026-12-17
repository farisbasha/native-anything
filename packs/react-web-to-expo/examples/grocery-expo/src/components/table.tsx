// `<table class="table">` inside `.table-wrap { overflow-x: auto }`. React Native has no table layout, and the pack has no rule
// for one (PORT-LOG.md, "tables"). This reproduces CSS automatic table layout from the content, measured in the port's fonts:
//   column min = the widest unbreakable piece of any of its cells (+ the cell padding), column max = the widest cell on one line;
//   if the minimums do not fit the wrapper, every column gets its minimum and the wrapper scrolls sideways;
//   if the maximums fit, the extra width is shared in proportion to the maximums;
//   otherwise each column gets min + (max - min) x (room left / (sum max - sum min)).
// Cells are vertically centred (`vertical-align: middle`) and left aligned: `.table th, .table td { text-align: left }` is more
// specific than `.ta-r`, so the right-aligned classes of the markup have no effect in the original.
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useTheme } from '../store';
import { font } from '../theme';
import { useMeasure, keyOf, type MeasureItem } from './measure';

/** What decides a cell's min-content and max-content width. */
export type Spec =
  | { t: 'text'; s: string; st: TextStyle; nowrap?: boolean }
  | { t: 'box'; w: number }
  | { t: 'row'; c: Spec[]; gap: number; wrap?: boolean; pad?: number }
  | { t: 'col'; c: Spec[]; pad?: number };

export interface Cell {
  node: ReactNode;
  spec: Spec;
  span?: number;
}

export interface Row {
  key: string;
  cells: Cell[];
  style?: StyleProp<ViewStyle>;
}

/** CSS line-break opportunities for min-content: spaces, and after a hyphen (Chrome breaks "INV-0001" as "INV-" / "0001"). */
function pieces(s: string): string[] {
  const out: string[] = [];
  for (const word of s.split(/\s+/)) {
    if (!word) continue;
    let cur = '';
    for (const ch of word) {
      cur += ch;
      if (ch === '-') {
        out.push(cur);
        cur = '';
      }
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : [''];
}

function collect(spec: Spec, out: MeasureItem[]) {
  if (spec.t === 'text') {
    out.push({ text: spec.s, style: spec.st });
    if (!spec.nowrap) for (const p of pieces(spec.s)) out.push({ text: p, style: spec.st });
  } else if (spec.t === 'row' || spec.t === 'col') for (const c of spec.c) collect(c, out);
}

type Widths = Map<string, number>;
const w = (m: Widths, text: string, style: TextStyle) => m.get(keyOf({ text, style })) ?? 0;

function minOf(spec: Spec, m: Widths): number {
  switch (spec.t) {
    case 'text':
      return spec.nowrap ? w(m, spec.s, spec.st) : Math.max(...pieces(spec.s).map((p) => w(m, p, spec.st)));
    case 'box':
      return spec.w;
    case 'row': {
      const mins = spec.c.map((c) => minOf(c, m));
      return (spec.pad ?? 0) + (spec.wrap ? Math.max(0, ...mins) : mins.reduce((a, b) => a + b, 0) + spec.gap * Math.max(0, mins.length - 1));
    }
    case 'col':
      return (spec.pad ?? 0) + Math.max(0, ...spec.c.map((c) => minOf(c, m)));
  }
}

function maxOf(spec: Spec, m: Widths): number {
  switch (spec.t) {
    case 'text':
      return w(m, spec.s, spec.st);
    case 'box':
      return spec.w;
    case 'row': {
      const maxs = spec.c.map((c) => maxOf(c, m));
      return (spec.pad ?? 0) + maxs.reduce((a, b) => a + b, 0) + spec.gap * Math.max(0, maxs.length - 1);
    }
    case 'col':
      return (spec.pad ?? 0) + Math.max(0, ...spec.c.map((c) => maxOf(c, m)));
  }
}

export interface TableProps {
  headers: string[];
  rows: Row[];
  foot?: Row;
  /** `.table th, td { padding: 12px 14px }`; `.table.compact`: 9 12; `.invoice-table`: 9 10. */
  padV: number;
  padH: number;
  /** `.table-card .table th:first-child / td:last-child`: 20. */
  edgePad?: number;
  thStyle?: TextStyle;
  /** `.table thead th { white-space: nowrap }` (not on the invoice table). */
  thNowrap?: boolean;
  thColor?: string;
  thBg?: string;
  /** Cells drawn with `overflow: hidden` around them (`.invoice-card`): no sideways scrolling. */
  clip?: boolean;
  /** The invoice table keeps the bottom border of its last row (the `.table` rule that removes it does not apply). */
  lastBorder?: boolean;
}

export const TH = font(10.5, 600, 1.5, { em: 0.08, upper: true });

export function Table({ headers, rows, foot, padV, padH, edgePad, thStyle = TH, thNowrap = true, thColor, thBg, clip, lastBorder }: TableProps) {
  const t = useTheme();
  const [avail, setAvail] = useState(0);
  const n = headers.length;
  const headSpecs: Spec[] = headers.map((h) => ({ t: 'text', s: h, st: thStyle, nowrap: thNowrap }));

  const items = useMemo(() => {
    const out: MeasureItem[] = [];
    headSpecs.forEach((s) => collect(s, out));
    rows.forEach((r) => r.cells.forEach((c) => collect(c.spec, out)));
    foot?.cells.forEach((c) => collect(c.spec, out));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headers.join('\u0001'), rows, foot]);
  const { widths, node, ready } = useMeasure(items);

  const padL = (i: number) => (i === 0 && edgePad !== undefined ? edgePad : padH);
  const padR = (i: number) => (i === n - 1 && edgePad !== undefined ? edgePad : padH);

  let cols: number[] | null = null;
  if (ready && avail > 0) {
    const mins = new Array(n).fill(0);
    const maxs = new Array(n).fill(0);
    const take = (i: number, spec: Spec) => {
      mins[i] = Math.max(mins[i], minOf(spec, widths));
      maxs[i] = Math.max(maxs[i], maxOf(spec, widths));
    };
    headSpecs.forEach((s, i) => take(i, s));
    for (const r of foot ? [...rows, foot] : rows) {
      let i = 0;
      for (const c of r.cells) {
        if ((c.span ?? 1) === 1) take(i, c.spec);
        i += c.span ?? 1;
      }
    }
    for (let i = 0; i < n; i++) {
      mins[i] = Math.ceil(mins[i]) + padL(i) + padR(i);
      maxs[i] = Math.ceil(maxs[i]) + padL(i) + padR(i);
    }
    const sMin = mins.reduce((a, b) => a + b, 0);
    const sMax = maxs.reduce((a, b) => a + b, 0);
    if (sMin >= avail) cols = mins;
    else if (sMax <= avail) cols = maxs.map((m) => m + ((avail - sMax) * m) / sMax);
    else cols = mins.map((m, i) => m + ((maxs[i] - m) * (avail - sMin)) / (sMax - sMin));
  }

  const width = cols ? cols.reduce((a, b) => a + b, 0) : 0;
  const cellBox = (i: number, span = 1): ViewStyle => {
    let cw = 0;
    for (let k = i; k < i + span && cols; k++) cw += cols[k];
    return {
      width: cw,
      paddingTop: padV,
      paddingBottom: padV,
      paddingLeft: padL(i),
      paddingRight: padR(i + span - 1),
      justifyContent: 'center',
      borderBottomWidth: 1,
      borderColor: t.border,
    };
  };

  const renderRow = (r: Row, isLast: boolean, extra?: ViewStyle) => {
    let i = 0;
    return (
      <View key={r.key} style={[{ flexDirection: 'row' }, r.style]}>
        {r.cells.map((c, k) => {
          const box = cellBox(i, c.span ?? 1);
          i += c.span ?? 1;
          return (
            <View key={k} style={[box, isLast ? { borderBottomWidth: 0 } : null, extra]}>
              {c.node}
            </View>
          );
        })}
      </View>
    );
  };

  const table = cols ? (
    <View style={{ width }}>
      <View style={{ flexDirection: 'row' }}>
        {headers.map((h, i) => (
          <View key={i} style={[cellBox(i), { backgroundColor: thBg ?? t.surface2 }]}>
            <Text style={[thStyle, { color: thColor ?? t.textFaint }]}>{h}</Text>
          </View>
        ))}
      </View>
      {/* `.table tbody tr:last-child td { border-bottom: none }` */}
      {rows.map((r, k) => renderRow(r, k === rows.length - 1 && !lastBorder))}
      {foot
        ? renderRow(foot, false, {
            backgroundColor: t.surface2,
            borderTopWidth: 2,
            borderTopColor: t.borderStrong,
          })
        : null}
    </View>
  ) : null;

  return (
    <View onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      {node}
      {clip ? (
        table
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {table}
        </ScrollView>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- specs for common cell contents

export const TD = font(13.5);
export const TD_STRONG = font(13.5, 600);
export const SMALL = font(12);

export const txt = (s: string, st: TextStyle = TD, nowrap = false): Spec => ({ t: 'text', s, st, nowrap });
