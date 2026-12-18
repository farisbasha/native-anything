// The original's tables are HTML tables with `table-layout: auto`: the browser sizes each column from the min-content and
// max-content widths of its cells. React Native has no table, and the pack has no rule for one (PORT-LOG.md, gaps), so the port
// computes the column widths the way CSS Tables Level 3 defines them ("Width distribution": sizing guesses), from the widths of
// the port's own strings, measured on the phone in the same font, size and weight (the method of form.10: a hidden Text and
// its layout). No width is taken from a capture.
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { TextStyle } from 'react-native';

export interface TextSpec {
  text: string;
  fontSize: number;
  fontWeight: TextStyle['fontWeight'];
  letterSpacing?: number;
}
/**
 * One piece of a cell, laid out in a row with the cell's gap:
 * - `nowrap`: white-space nowrap (min = max = the string);
 * - `words`: normal wrapping (min = the widest word);
 * - `anywhere`: overflow-wrap: anywhere (min = the widest character);
 * - a box of a fixed width (an avatar, a checkbox, an icon).
 */
export type Part = { spec: TextSpec; wrap: 'nowrap' | 'words' | 'anywhere' } | { box: number };
export interface CellContent {
  parts: Part[];
  gap?: number;
}

const keyOf = (s: TextSpec) => `${s.fontSize}|${String(s.fontWeight)}|${s.letterSpacing ?? 0}|${s.text}`;

function piecesOf(part: Part): TextSpec[] {
  if ('box' in part) return [];
  const all = [part.spec];
  if (part.wrap === 'words') for (const word of part.spec.text.split(/\s+/)) if (word) all.push({ ...part.spec, text: word });
  if (part.wrap === 'anywhere') for (const ch of new Set(Array.from(part.spec.text))) all.push({ ...part.spec, text: ch });
  return all;
}

/** Measures strings with hidden Texts (opacity 0: laid out, not drawn, and not part of the element tree). */
export function useTextWidths(specs: TextSpec[]): { widths: Map<string, number> | null; measurer: ReactNode } {
  const unique = useMemo(() => {
    const map = new Map<string, TextSpec>();
    for (const s of specs) map.set(keyOf(s), s);
    return map;
  }, [specs]);
  const signature = useMemo(() => [...unique.keys()].sort().join('\n'), [unique]);
  const found = useRef(new Map<string, number>());
  const [widths, setWidths] = useState<{ signature: string; map: Map<string, number> } | null>(null);
  const done = widths !== null && widths.signature === signature;
  const measurer = done ? null : (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, top: 0, width: 4000, opacity: 0, alignItems: 'flex-start' }}
    >
      {[...unique.entries()].map(([key, s]) => (
        <Text
          key={key}
          style={{ fontSize: s.fontSize, fontWeight: s.fontWeight, letterSpacing: s.letterSpacing }}
          onLayout={(event) => {
            found.current.set(key, event.nativeEvent.layout.width);
            if ([...unique.keys()].every((k) => found.current.has(k)))
              setWidths({ signature, map: new Map(found.current) });
          }}
        >
          {s.text}
        </Text>
      ))}
    </View>
  );
  return { widths: done ? widths.map : null, measurer };
}

export function specsOf(cells: CellContent[]): TextSpec[] {
  return cells.flatMap((cell) => cell.parts.flatMap(piecesOf));
}

/** min-content and max-content width of one cell's content (padding not included). */
export function cellWidths(cell: CellContent, widths: Map<string, number>): { min: number; max: number } {
  let min = 0;
  let max = 0;
  for (const part of cell.parts) {
    if ('box' in part) {
      min += part.box;
      max += part.box;
      continue;
    }
    const full = widths.get(keyOf(part.spec)) ?? 0;
    max += full;
    if (part.wrap === 'nowrap') min += full;
    else
      min += Math.max(
        0,
        ...piecesOf(part)
          .slice(1)
          .map((s) => widths.get(keyOf(s)) ?? 0),
      );
  }
  const gaps = Math.max(0, cell.parts.length - 1) * (cell.gap ?? 0);
  return { min: min + gaps, max: max + gaps };
}

export interface ColumnSize {
  min: number;
  max: number;
  /** a specified width (`width: 42px` on the cells, border-box) */
  fixed?: number;
}

/**
 * CSS Tables 3, distributing the table width over the columns:
 * - every column gets at least its min-content width (a fixed column: max(min, specified));
 * - between the min-content-specified guess and the max-content guess, the widths are their linear combination;
 * - above the max-content guess, the excess goes to the auto columns in proportion to their max-content widths.
 */
export function distribute(columns: ColumnSize[], tableWidth: number): number[] {
  const minSpec = columns.map((c) => (c.fixed !== undefined ? Math.max(c.min, c.fixed) : c.min));
  const maxGuess = columns.map((c, i) => (c.fixed !== undefined ? minSpec[i] : Math.max(c.max, c.min)));
  const sumMin = minSpec.reduce((a, b) => a + b, 0);
  const sumMax = maxGuess.reduce((a, b) => a + b, 0);
  if (tableWidth <= sumMin) return minSpec;
  if (tableWidth <= sumMax) {
    const t = sumMax === sumMin ? 0 : (tableWidth - sumMin) / (sumMax - sumMin);
    return minSpec.map((m, i) => m + (maxGuess[i] - m) * t);
  }
  const autos = columns.map((c, i) => (c.fixed === undefined ? maxGuess[i] : 0));
  const sumAuto = autos.reduce((a, b) => a + b, 0);
  const excess = tableWidth - sumMax;
  return maxGuess.map((m, i) => m + (sumAuto > 0 ? (excess * autos[i]) / sumAuto : 0));
}
