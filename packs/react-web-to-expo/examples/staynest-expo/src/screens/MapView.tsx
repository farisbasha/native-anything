// pages/MapView.jsx of the original: a city select, the India outline with city labels and price pins, the preview card and
// the first six stays as buttons.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Star } from 'lucide-react-native';
import { useStore } from '../state/store';
import { CITIES } from '../lib/data';
import { inr } from '../lib/storage';
import { Page } from './Layout';
import { Btn, Card, Grad, H3, PageHead, Select } from '../ui/kit';
import { S, T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { alpha, mix, WARN } from '../ui/tokens';

const INDIA =
  'M30 4 L40 6 L44 14 L41 20 L50 24 L60 26 L66 32 L60 38 L52 36 L48 42 L46 52 L42 62 L40 72 L36 84 L32 94 L28 88 L26 78 L22 68 L18 58 L14 50 L10 44 L16 40 L22 38 L24 30 L26 22 L28 14 Z';

export default function MapView() {
  const t = useTheme();
  const { hotels } = useStore();
  const [active, setActive] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const list = hotels.filter((h) => !city || h.city === city);
  const sel = hotels.find((h) => h.id === active);
  return (
    <Page>
      <PageHead title="Map view" sub="Tap a price pin to preview a stay. Pins pulse when a deal is live.">
        <Select
          value={city}
          onChange={setCity}
          options={[{ value: '', label: 'All of India' }, ...CITIES.map((c) => ({ value: c.name, label: c.name }))]}
          style={{ width: 200 }}
        />
      </PageHead>
      {/* .map-layout: one column below 1000px, gap var(--gap) */}
      <View style={{ gap: t.gap }}>
        {/* .card.map: padding 0, min-height 480 below 1000px, overflow hidden; the radial accent glow is not drawn (gap) */}
        <Card pad={0} style={{ minHeight: 480, overflow: 'hidden' }}>
          {/* .india: inset 4% 10%, 80% x 92%, viewBox 0 0 70 100, xMidYMid meet */}
          <View style={{ position: 'absolute', left: '10%', top: '4%', width: '80%', height: '92%' }} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="0 0 70 100" preserveAspectRatio="xMidYMid meet">
              <Path d={INDIA} fill={mix(t.accent, 0.1, t.c.surface2)} stroke={alpha(t.accent, 0.4)} strokeWidth={0.4} />
            </Svg>
          </View>
          {CITIES.map((c) => (
            // .city-label: translate(-50%, 18px), .72rem 700 muted, no wrap; a span with a click handler, not a control on the web
            <View
              key={c.name}
              style={{ position: 'absolute', left: `${c.x * 1.43}%`, top: `${c.y}%`, transform: [{ translateX: '-50%' }, { translateY: 18 }] }}
              onTouchEnd={() => setCity(c.name)}
            >
              <T numberOfLines={1} style={[size(11.52), font('700'), { color: t.c.muted }]}>
                {c.emoji} {c.name}
              </T>
            </View>
          ))}
          {list.map((h) => {
            const on = active === h.id;
            const label = `₹${((h.price * (1 - h.discount / 100)) / 1000).toFixed(1)}k`;
            return (
              // .pin: translate(-50%, -50%), .72rem 800, padding 3 7, radius 999, 1 dp border; active: accent, white, scale 1.2, z 5
              <Pressable
                key={h.id}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => setActive(h.id)}
                style={{
                  position: 'absolute',
                  left: `${h.x * 1.43}%`,
                  top: `${h.y}%`,
                  transform: [{ translateX: '-50%' }, { translateY: '-50%' }, { scale: on ? 1.2 : 1 }],
                  zIndex: on ? 5 : 0,
                  paddingVertical: 3,
                  paddingHorizontal: 7,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: t.c.border,
                  backgroundColor: on ? t.accent : t.c.surface,
                  elevation: 2,
                }}
              >
                <T numberOfLines={1} style={[{ fontSize: 11.52 }, font('800'), { color: on ? '#ffffff' : t.c.text, includeFontPadding: false }]}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </Card>
        {/* .map-side: a column, gap 10 */}
        <View style={{ gap: 10 }}>
          {sel ? (
            <Card key={sel.id}>
              <Grad deg={135} colors={[sel.grad[0], sel.grad[1]]} style={{ height: 140, borderRadius: t.radius, alignItems: 'center', justifyContent: 'center' }}>
                <T style={size(54)}>{sel.icon}</T>
              </Grad>
              <H3 style={{ marginTop: 18 }}>{sel.name}</H3>
              <T style={{ color: t.c.muted, marginBottom: 8 }}>
                {sel.area}, {sel.city} · <Star size={13} fill={t.c.muted} color={WARN} /> {sel.rating}
              </T>
              <T style={{ marginBottom: 8 }}>
                <S style={[{ fontSize: 18.4 }, font('800')]}>{inr(sel.price * (1 - sel.discount / 100))}</S> / night
              </T>
              <Btn label="View & book" kind="primary" block link onPress={() => router.push(`/hotel/${sel.id}`)} />
            </Card>
          ) : (
            <Card>
              <T style={{ color: t.c.muted }}>Select a pin to see details.</T>
            </Card>
          )}
          {list.slice(0, 6).map((h) => (
            // .card.map-item: a button; row, gap 10, padding 10 12, the button's 13.333px font with line-height normal
            <Pressable
              key={h.id}
              accessibilityRole="button"
              accessibilityLabel={`${h.icon} ${h.name} ${h.city} · ${inr(h.price)}`}
              onPress={() => setActive(h.id)}
            >
              <Card pad={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderColor: active === h.id ? t.accent : t.c.border }}>
                <T style={{ fontSize: 24, lineHeight: undefined, includeFontPadding: false }}>{h.icon}</T>
                <View style={{ flexShrink: 1 }}>
                  <T style={[{ fontSize: 14.08, lineHeight: undefined, includeFontPadding: false }, font('700')]}>{h.name}</T>
                  <T style={{ fontSize: 11.11, lineHeight: undefined, includeFontPadding: false, color: t.c.muted }}>
                    {h.city} · {inr(h.price)}
                  </T>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      </View>
    </Page>
  );
}
