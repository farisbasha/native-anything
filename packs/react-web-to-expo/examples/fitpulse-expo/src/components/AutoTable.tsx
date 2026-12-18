// A <table> with `width: 100%` and automatic layout. No pack rule covers tables (PORT-LOG). The column widths follow the
// CSS 2.1 automatic table layout (section 17.5.2.2, which Chrome implements): each column's minimum (its longest word)
// and maximum (its widest cell on one line) widths, plus the cell padding; when the maxima fit, the spare width is shared
// in proportion to them; otherwise every column gets its minimum plus a share of the rest in proportion to max - min.
// The texts are measured once in a hidden layer in the same font, so no width is typed in.
import { useMemo, useState, type ReactNode } from 'react';
import { Text, View, type TextStyle } from 'react-native';

export type Cell = { text: string; style: TextStyle; render?: (width: number) => ReactNode; extra?: number };

type Props = { rows: Cell[][]; padX: number; padY: number; border: string };

/** Measures again whenever a text changes (a deleted workout, another order). */
export function AutoTable(props: Props) {
  const sig = props.rows.map((r) => r.map((c) => c.text).join('\t')).join('\n');
  return <Measured key={sig} {...props} />;
}

function Measured({ rows, padX, padY, border }: Props) {
  const cols = rows[0]?.length ?? 0;
  const [avail, setAvail] = useState(0);
  const [maxW, setMaxW] = useState<Record<string, number>>({});
  const [minW, setMinW] = useState<Record<string, number>>({});
  const items = useMemo(() => {
    const out: { key: string; text: string; style: TextStyle; col: number; kind: 'max' | 'min'; extra: number }[] = [];
    rows.forEach((r, ri) =>
      r.forEach((c, ci) => {
        out.push({ key: `x${ri}.${ci}`, text: c.text, style: c.style, col: ci, kind: 'max', extra: c.extra ?? 0 });
        c.text.split(/\s+/).forEach((w, wi) => out.push({ key: `n${ri}.${ci}.${wi}`, text: w, style: c.style, col: ci, kind: 'min', extra: c.extra ?? 0 }));
      }),
    );
    return out;
  }, [rows]);
  const measured = Object.keys(maxW).length + Object.keys(minW).length >= items.length;
  const widths = useMemo(() => {
    if (!measured || !avail) return null;
    const mx = Array(cols).fill(0);
    const mn = Array(cols).fill(0);
    for (const it of items) {
      const w = (it.kind === 'max' ? maxW[it.key] : minW[it.key]) + it.extra + 2 * padX;
      if (it.kind === 'max') mx[it.col] = Math.max(mx[it.col], w);
      else mn[it.col] = Math.max(mn[it.col], w);
    }
    for (let i = 0; i < cols; i++) mx[i] = Math.max(mx[i], mn[i]);
    const sMax = mx.reduce((a, b) => a + b, 0);
    const sMin = mn.reduce((a, b) => a + b, 0);
    if (sMax <= avail) return mx.map((w) => w + ((avail - sMax) * w) / sMax);
    if (sMin >= avail) return mn;
    const spread = sMax - sMin || 1;
    return mn.map((w, i) => w + ((avail - sMin) * (mx[i] - mn[i])) / spread);
  }, [measured, avail, items, maxW, minW, padX, cols]);

  return (
    <View onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      {!measured ? (
        <View pointerEvents="none" style={{ position: 'absolute', opacity: 0, width: 4000, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {items.map((it) => (
            <Text
              key={it.key}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                (it.kind === 'max' ? setMaxW : setMinW)((m) => (m[it.key] === w ? m : { ...m, [it.key]: w }));
              }}
              style={it.style}
            >
              {it.text}
            </Text>
          ))}
        </View>
      ) : null}
      {widths
        ? rows.map((r, ri) => (
            <View key={ri} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: border }}>
              {r.map((c, ci) => (
                <View key={ci} style={{ width: widths[ci], paddingVertical: padY, paddingHorizontal: padX, justifyContent: 'center' }}>
                  {c.render ? c.render(widths[ci] - 2 * padX) : <Text style={c.style}>{c.text}</Text>}
                </View>
              ))}
            </View>
          ))
        : null}
    </View>
  );
}
