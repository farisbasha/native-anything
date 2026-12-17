// Measures text widths in the port's own fonts with hidden Texts and onTextLayout (the technique of form.10). Used where the
// original's widths come from its content: selects sized by their options, auto table columns, a nowrap label that widens a grid.
// The container has opacity 0, so nothing is drawn and the in-app tree skips it.
import { useMemo, useState, type ReactNode } from 'react';
import { Text, View, type TextStyle } from 'react-native';

export interface MeasureItem {
  text: string;
  style: TextStyle;
}

export const keyOf = (it: MeasureItem) => `${JSON.stringify(it.style)}|${it.text}`;

export function useMeasure(items: MeasureItem[]): { widths: Map<string, number>; node: ReactNode; ready: boolean } {
  const [widths, setWidths] = useState<Map<string, number>>(() => new Map());
  const pending = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<MeasureItem & { key: string }> = [];
    for (const it of items) {
      const key = keyOf(it);
      if (seen.has(key) || widths.has(key)) continue;
      seen.add(key);
      out.push({ ...it, key });
    }
    return out;
  }, [items, widths]);

  const node = pending.length ? (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width: 10000, opacity: 0, alignItems: 'flex-start' }}
    >
      {pending.map((it) => (
        <Text
          key={it.key}
          numberOfLines={1}
          style={[it.style, { alignSelf: 'flex-start' }]}
          onTextLayout={(e) => {
            const w = Math.max(0, ...e.nativeEvent.lines.map((l) => l.width));
            setWidths((prev) => {
              if (prev.get(it.key) === w) return prev;
              const next = new Map(prev);
              next.set(it.key, w);
              return next;
            });
          }}
        >
          {it.text || ' '}
        </Text>
      ))}
    </View>
  ) : null;

  return { widths, node, ready: pending.length === 0 };
}
