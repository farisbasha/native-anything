import type { Href } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { A, HIDDEN, Txt } from './html';

/**
 * A sentence with controls inside it (`<p><a>Sign in</a> or <a>Sign up</a> to comment</p>`).
 *
 * On the web the sentence is one text node with the links as separate controls in the middle of it. A React Native
 * `Text` that nests another `Text` is ONE node: the link would not be a control of its own, and a screen reader or a
 * test would find "Sign in or Sign up to comment" as plain text. This component keeps both:
 *  - one `Text` holds the sentence, with a run of non-breaking spaces where each link goes (so it wraps like the web
 *    paragraph and its text is exactly the sentence);
 *  - each link is a real pressable placed over its gap.
 * Positions come from measuring: the width of every label and of a non-breaking space, then `onTextLayout` of the
 * sentence says which line holds the gap and what precedes it on that line.
 */
export type Piece = string | { link: string; href: Href };

const NBSP = ' ';
const probe = (label: string, onWidth: (w: number) => void, style = {}) => (
  <Text
    key={label}
    {...HIDDEN}
    numberOfLines={1}
    style={[s.probe, style]}
    onTextLayout={(e) => onWidth(e.nativeEvent.lines[0]?.width ?? 0)}
  >
    {label}
  </Text>
);

export function Prose({ pieces }: { pieces: Piece[] }) {
  const labels = pieces.filter((p): p is { link: string; href: Href } => typeof p !== 'string');
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [nbsp, setNbsp] = useState(0);
  const [lines, setLines] = useState<{ text: string; y: number }[]>([]);
  const [prefixW, setPrefixW] = useState<Record<string, number>>({});

  const ready = nbsp > 0 && labels.every((l) => widths[l.link]);
  // the sentence with a gap of whole non-breaking spaces at each link
  let text = '';
  const gaps: { link: string; href: Href; at: number }[] = [];
  for (const p of pieces) {
    if (typeof p === 'string') text += p;
    else {
      gaps.push({ ...p, at: text.length });
      text += NBSP.repeat(ready ? Math.max(1, Math.round(widths[p.link] / nbsp)) : 1);
    }
  }
  // line of every gap and the text before the gap on that line
  let offset = 0;
  const lineOf = lines.map((l) => {
    const from = offset;
    offset += l.text.length;
    return { l, from, to: offset };
  });
  const placed = gaps.map((g) => {
    const row = lineOf.find((r) => g.at >= r.from && g.at < r.to);
    const before = row ? text.slice(row.from, g.at) : '';
    return { ...g, row, before };
  });

  return (
    <View>
      {probe(NBSP.repeat(40), (w) => setNbsp(w / 40))}
      {labels.map((l) =>
        probe(l.link, (w) => setWidths((o) => (o[l.link] === w ? o : { ...o, [l.link]: w }))),
      )}
      {ready
        ? placed.map(
            (g) =>
              g.before &&
              probe(
                g.before,
                (w) => setPrefixW((o) => (o[g.link + g.at] === w ? o : { ...o, [g.link + g.at]: w })),
                {},
              ),
          )
        : null}
      <Txt
        onTextLayout={(e) => {
          // layout fires again after every render: only a changed measure may set state, or this loops forever
          const next = e.nativeEvent.lines.map((l) => ({ text: l.text, y: l.y }));
          setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
        }}
      >
        {text}
      </Txt>
      {ready
        ? placed.map((g) =>
            g.row ? (
              <View
                key={g.link + g.at}
                style={{
                  position: 'absolute',
                  left: g.before ? (prefixW[g.link + g.at] ?? 0) : 0,
                  top: g.row.l.y,
                }}
              >
                <A href={g.href}>{g.link}</A>
              </View>
            ) : null,
          )
        : null}
    </View>
  );
}

const s = StyleSheet.create({
  probe: {
    position: 'absolute',
    left: 0,
    top: 0,
    opacity: 0,
    width: 2000,
    fontFamily: 'serif',
    fontSize: 16,
    lineHeight: 22,
  },
});
