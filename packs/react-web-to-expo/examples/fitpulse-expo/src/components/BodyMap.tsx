// Port of src/components/BodyMap.jsx: the same paths in a 180 x 280 viewBox, front and back side by side (.bodymap:
// centred row, gap 8; .bm-side: flex 1; svg width 100%, max-width 160). Regions are tinted
// color-mix(--accent calc(15% + heat * 70%), --surface2), the chosen one in --accent; tapping one filters.
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { font, mix, useT } from '../lib/theme';

const REGIONS: Record<'front' | 'back', { m: string; d: string }[]> = {
  front: [
    { m: 'Shoulders', d: 'M58 62 q-14 4 -16 20 l12 4 q4 -14 12 -16z M122 62 q14 4 16 20 l-12 4 q-4 -14 -12 -16z' },
    { m: 'Chest', d: 'M66 66 h22 v26 q-14 4 -24 -4z M92 66 h22 l2 22 q-10 8 -24 4z' },
    { m: 'Biceps', d: 'M42 88 l12 4 l-4 30 l-12 -4z M138 88 l-12 4 l4 30 l12 -4z' },
    { m: 'Core', d: 'M70 96 h40 v52 q-20 8 -40 0z' },
    { m: 'Quads', d: 'M68 156 h20 l-2 64 h-16z M92 156 h20 l-2 64 h-16z' },
    { m: 'Calves', d: 'M70 226 h14 l-2 46 h-10z M96 226 h14 l-2 46 h-10z' },
  ],
  back: [
    { m: 'Shoulders', d: 'M58 62 q-14 4 -16 20 l12 4 q4 -14 12 -16z M122 62 q14 4 16 20 l-12 4 q-4 -14 -12 -16z' },
    { m: 'Back', d: 'M66 64 h48 l-4 60 q-20 8 -40 0z' },
    { m: 'Triceps', d: 'M42 88 l12 4 l-4 30 l-12 -4z M138 88 l-12 4 l4 30 l12 -4z' },
    { m: 'Glutes', d: 'M68 130 h44 v26 q-22 10 -44 0z' },
    { m: 'Hamstrings', d: 'M68 160 h20 l-2 60 h-16z M92 160 h20 l-2 60 h-16z' },
    { m: 'Calves', d: 'M70 226 h14 l-2 46 h-10z M96 226 h14 l-2 46 h-10z' },
  ],
};
const BODY = 'M60 58 h60 q22 4 24 30 l-8 40 l-8 -2 l2 -30 l-6 8 v52 l-2 70 l-4 50 h-14 l-4 -64 l-4 64 h-14 l-4 -50 l-2 -70 v-52 l-6 -8 l2 30 l-8 2 l-8 -40 q2 -26 24 -30z';

function Side({ side, value, onChange, heat }: { side: 'front' | 'back'; value: string; onChange: (m: string) => void; heat: Record<string, number> }) {
  const t = useT();
  const [w, setW] = useState(0);
  const sw = Math.min(160, w);
  return (
    <View style={{ flex: 1, alignItems: 'center' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {sw ? (
        <Svg width={sw} height={(sw * 280) / 180} viewBox="0 0 180 280">
          <Circle cx="90" cy="34" r="20" fill={t.surface2} stroke={t.border} strokeWidth={1.5} />
          <Path d={BODY} fill={t.surface2} stroke={t.border} strokeWidth={1.5} />
          {REGIONS[side].map((r) => (
            <Path
              key={r.m + side}
              d={r.d}
              fill={value === r.m ? t.accent : mix(t.accent, 15 + (heat[r.m] || 0) * 70, t.surface2)}
              stroke={t.surface}
              strokeWidth={1.5}
              onPress={() => onChange(value === r.m ? '' : r.m)}
            />
          ))}
        </Svg>
      ) : null}
      {/* .bm-side small: uppercase (text.07), 700, .7rem, letter-spacing .08em (text.08) */}
      <Text style={[font(11.2, 700, 1.5, 0.08), { color: t.muted, textTransform: 'uppercase', textAlign: 'center' }]}>{side}</Text>
    </View>
  );
}

export default function BodyMap({ value, onChange, heat = {} }: { value: string; onChange: (m: string) => void; heat?: Record<string, number> }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
      {(['front', 'back'] as const).map((side) => (
        <Side key={side} side={side} value={value} onChange={onChange} heat={heat} />
      ))}
    </View>
  );
}
