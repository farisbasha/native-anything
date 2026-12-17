// Ports of SearchInput.jsx, StatCard.jsx and BarChart.jsx.
import { useId } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, Line, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../store';
import { BASE, SANS, font } from '../theme';
import { Input } from './ui';

/**
 * `.search-input`: the icon is absolute at left 11, vertically centred, 13 px, opacity 0.6; the input has padding-left 34;
 * the clear button is absolute at right 8, 20 x 20, round, surface-2, muted, 14 px, line-height 1.
 */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <View style={style}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 11, top: 0, bottom: 0, justifyContent: 'center', zIndex: 1 }}>
        <Text style={[font(13), { opacity: 0.6, color: t.text }]}>🔍</Text>
      </View>
      {/* aria-label = placeholder */}
      <Input value={value} onChangeText={onChange} placeholder={placeholder} label={placeholder} style={{ paddingLeft: 34 }} />
      {value ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', right: 8, top: 0, bottom: 0, justifyContent: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => onChange('')}
            style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={[font(14, 400, 1), { color: t.textMuted }]}>×</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const TONE: Record<string, string> = {
  default: '#7457b8',
  teal: '#b7a2f0',
  green: '#4ade80',
  blue: '#60a5fa',
  amber: '#fbbf24',
  rose: '#f87171',
  violet: '#c084fc',
};

/**
 * `.stat-card` inside `.orbid-dark-band` (StatCard.jsx): padding 18 18 16, radius 14, a column with gap 12 and
 * space-between; `.stat-top` is a row with gap 8 (dot 6 x 6, label flex 1, icon 14 px at opacity 0.75).
 */
export function StatCard({
  icon,
  label,
  value,
  sub,
  tone = 'default',
  onPress,
}: {
  icon?: string;
  label: string;
  value: string;
  sub?: string;
  tone?: string;
  onPress?: () => void;
}) {
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
        <View aria-hidden style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: TONE[tone] ?? TONE.default }} />
        <Text style={[font(10.5, 600, 1.5, { em: 0.08, upper: true }), { color: '#9ca3af', flex: 1 }]}>{label}</Text>
        {icon ? <Text style={[font(14), { color: '#ffffff', opacity: 0.75 }]}>{icon}</Text> : null}
      </View>
      <View>
        <Text style={[font(30, 400, 1.05, { serif: true, em: -0.02 }), { color: '#ffffff' }]}>{value}</Text>
        {sub ? <Text style={[font(11.5), { color: '#7c8591', marginTop: 4 }]}>{sub}</Text> : null}
      </View>
    </>
  );
  const box: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 14,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 16,
    justifyContent: 'space-between',
    rowGap: 12,
  };
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value}${sub ? ` ${sub}` : ''}`} onPress={onPress} style={box}>
      {body}
    </Pressable>
  ) : (
    <View style={box}>{body}</View>
  );
}

/** `.orbid-dark-band` at <= 720 px: #070709, radius 14, padding 16, a column with gap 20. */
export function DarkBand({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: '#070709',
        borderRadius: 14,
        padding: 16,
        rowGap: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        overflow: 'hidden',
        shadowColor: '#070709',
        shadowOpacity: 0.18,
        shadowRadius: 44,
        shadowOffset: { width: 0, height: 18 },
        elevation: 6,
      }}
    >
      {children}
    </View>
  );
}

/**
 * BarChart.jsx: an SVG, viewBox 600 x (height + 30), width 100%, height (height + 30), drawn with react-native-svg.
 * The web tree lists the svg as one image named "bar chart"; its texts are SVG text there and here.
 */
export function BarChart({
  data = [],
  height = 200,
  color = 'currentColor',
  textColor,
  valueFormat = (v: number) => String(v),
  showValues = true,
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  textColor: string;
  valueFormat?: (v: number) => string;
  showValues?: boolean;
}) {
  const patternId = `barcode-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const max = Math.max(1, ...data.map((d) => d.value));
  const n = data.length || 1;
  const barGap = 8;
  const chartW = 600;
  const barW = (chartW - barGap * (n - 1)) / n;
  const stroke = color === 'currentColor' ? textColor : color;

  if (data.length === 0) {
    return (
      <View style={{ padding: 40 }}>
        <Text style={[font(BASE), { color: textColor, textAlign: 'center' }]}>No data to display</Text>
      </View>
    );
  }

  return (
    <View style={{ width: '100%' }}>
      <Svg accessibilityRole="image" accessibilityLabel="bar chart" width="100%" height={height + 30} viewBox={`0 0 ${chartW} ${height + 30}`}>
        <Defs>
          <Pattern id={patternId} width={4} height={10} patternUnits="userSpaceOnUse">
            <Line x1={1} y1={0} x2={1} y2={10} stroke={stroke} strokeWidth={1.6} />
          </Pattern>
        </Defs>
        <Line x1={0} x2={chartW} y1={height} y2={height} stroke={textColor} strokeOpacity={0.16} strokeWidth={1} />
        {[0.33, 0.66, 1].map((g) => (
          <Line key={g} x1={0} x2={chartW} y1={height * (1 - g)} y2={height * (1 - g)} stroke={textColor} strokeOpacity={0.07} strokeWidth={1} />
        ))}
        {data.map((d, i) => {
          const h = max > 0 ? (d.value / max) * (height - 14) : 0;
          const x = i * (barW + barGap);
          const y = height - h;
          return (
            <G key={d.label + i}>
              {d.value > 0 ? (
                <Rect x={x} y={y} width={barW} height={Math.max(2, h)} fill={`url(#${patternId})`} opacity={0.92} />
              ) : (
                <Rect x={x} y={height - 3} width={barW} height={3} fill={textColor} opacity={0.14} />
              )}
              {showValues && d.value > 0 ? (
                <SvgText x={x + barW / 2} y={Math.max(10, y - 5)} textAnchor="middle" fontSize={9} fontFamily={SANS} fill={textColor} opacity={0.72}>
                  {valueFormat(d.value)}
                </SvgText>
              ) : null}
              <SvgText x={x + barW / 2} y={height + 19} textAnchor="middle" fontSize={9.5} fontFamily={SANS} fill={textColor} opacity={0.56}>
                {d.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
