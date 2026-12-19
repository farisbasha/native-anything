// pages/Insights.jsx of the original: four stats, the monthly spend bar chart, the spend-by-city donut, the loyalty card.
// The original draws the charts with recharts; the port draws the same marks with react-native-svg (gap in PORT-LOG.md).
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { Wallet, Moon, MapPinned, Award } from 'lucide-react-native';
import { useStore } from '../state/store';
import { inr } from '../lib/storage';
import { inrDigits, monthShort } from '../lib/format';
import { nightsBetween, TIERS } from '../lib/data';
import { Page } from './Layout';
import { Card, H3, Muted, PageHead, Ring, Stat } from '../ui/kit';
import { T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';

const COLORS = ['#0ea5e9', '#8b5cf6', '#f97316', '#10b981', '#e11d48', '#f59e0b'];

// The card's content box at this width: 352 (content) - 2 x 1 (border) - 2 x 22 (padding).
const CHART_W = 306;
const CHART_H = 260; // ResponsiveContainer height={260}

/** recharts' getNiceTickValues for a [0, max] domain and tickCount 5 (its getFormatStep: step ratio rounded up to 0.05). */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1, 2, 3, 4];
  const rough = max / 4;
  const digits = Math.floor(Math.log10(rough)) + 1;
  const unit = Math.pow(10, digits);
  const scale = digits !== 1 ? 0.05 : 0.1;
  for (let fix = 0; ; fix++) {
    const step = (Math.ceil(rough / unit / scale) * scale + fix * scale) * unit;
    if (step * 4 >= max) return [0, 1, 2, 3, 4].map((i) => Math.round(step * i));
  }
}

function BarChart({ data }: { data: { m: string; spend: number }[] }) {
  const t = useTheme();
  // recharts defaults: margin 5 on each side, YAxis width 60, XAxis height 30, tick size 6, barCategoryGap 10%.
  const left = 5 + 60;
  const top = 5;
  const right = CHART_W - 5;
  const bottom = CHART_H - 5 - 30;
  const ticks = niceTicks(Math.max(...data.map((d) => d.spend)));
  const top4 = ticks[4];
  const y = (v: number) => bottom - ((bottom - top) * v) / top4;
  const band = (right - left) / data.length;
  const gap = band * 0.1;
  const bw = band - 2 * gap;
  const r = 8;
  return (
    <Svg width={CHART_W} height={CHART_H}>
      {ticks.map((v) => (
        <Line key={v} x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={t.c.border} strokeDasharray="3 3" />
      ))}
      <Line x1={left} x2={left} y1={top} y2={bottom} stroke={t.c.muted} />
      <Line x1={left} x2={right} y1={bottom} y2={bottom} stroke={t.c.muted} />
      {ticks.map((v) => (
        <G key={'y' + v}>
          <Line x1={left - 6} x2={left} y1={y(v)} y2={y(v)} stroke={t.c.muted} />
          <SvgText x={left - 8} y={y(v) + 4} fontSize={12} fill={t.c.muted} textAnchor="end">{`₹${v / 1000}k`}</SvgText>
        </G>
      ))}
      {data.map((d, i) => {
        const cx = left + band * i + band / 2;
        const x = left + band * i + gap;
        const h = bottom - y(d.spend);
        const rr = Math.min(r, h, bw / 2);
        return (
          <G key={d.m}>
            <Line x1={cx} x2={cx} y1={bottom} y2={bottom + 6} stroke={t.c.muted} />
            <SvgText x={cx} y={bottom + 6 + 12} fontSize={12} fill={t.c.muted} textAnchor="middle">{d.m}</SvgText>
            {h > 0 ? (
              <Path
                d={`M${x},${bottom} L${x},${bottom - h + rr} Q${x},${bottom - h} ${x + rr},${bottom - h} L${x + bw - rr},${bottom - h} Q${x + bw},${bottom - h} ${x + bw},${bottom - h + rr} L${x + bw},${bottom} Z`}
                fill={t.accent}
              />
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

function Donut({ data }: { data: { name: string; value: number }[] }) {
  // <Pie innerRadius={60} outerRadius={95} paddingAngle={4}>, centred, from 0 deg counter-clockwise (recharts' default angles).
  const cx = CHART_W / 2;
  const cy = CHART_H / 2;
  const total = data.reduce((s, d) => s + d.value, 0);
  const n = data.filter((d) => d.value > 0).length;
  const real = 360 - n * 4;
  const pt = (r: number, a: number) => [cx + r * Math.cos((-a * Math.PI) / 180), cy + r * Math.sin((-a * Math.PI) / 180)];
  let start = 0;
  return (
    <Svg width={CHART_W} height={CHART_H}>
      {data.map((d, i) => {
        const sweep = total ? (real * d.value) / total : 0;
        const a0 = start;
        const a1 = start + sweep;
        start = a1 + 4;
        const large = sweep > 180 ? 1 : 0;
        const [x0, y0] = pt(95, a0);
        const [x1, y1] = pt(95, a1);
        const [x2, y2] = pt(60, a1);
        const [x3, y3] = pt(60, a0);
        return (
          <Path
            key={d.name}
            d={`M${x0},${y0} A95,95 0 ${large} 0 ${x1},${y1} L${x2},${y2} A60,60 0 ${large} 1 ${x3},${y3} Z`}
            fill={COLORS[i % COLORS.length]}
            stroke="#fff"
          />
        );
      })}
    </Svg>
  );
}

export default function Insights() {
  const t = useTheme();
  const { bookings, byId, points, tier, nextTier } = useStore();
  const valid = bookings.filter((b) => b.status !== 'cancelled');
  const spend = valid.reduce((s, b) => s + b.total, 0);
  const nights = valid.reduce((s, b) => s + nightsBetween(b.checkIn, b.checkOut), 0);
  const cities: Record<string, number> = {};
  valid.forEach((b) => {
    const c = byId(b.hotelId)?.city || 'Other';
    cities[c] = (cities[c] || 0) + b.total;
  });
  const pie = Object.entries(cities).map(([name, value]) => ({ name, value: Math.round(value) }));
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() - 4 + i);
    const key = d.toISOString().slice(0, 7);
    return { m: monthShort(d), spend: Math.round(valid.filter((b) => b.checkIn.slice(0, 7) === key).reduce((s, b) => s + b.total, 0)) };
  });
  const toNext = nextTier ? nextTier.min - points : 0;

  return (
    <Page>
      <PageHead title="Travel insights" sub="Your travel story in numbers." />
      {/* .grid.stats: one column at this width (auto-fit, minmax(200px, 1fr)) */}
      <View style={{ gap: t.gap }}>
        <Stat icon={Wallet} label="Total spent" value={inr(spend)} sub={`${valid.length} bookings`} />
        <Stat icon={Moon} label="Nights stayed" value={nights} sub="across all trips" tone="info" />
        <Stat icon={MapPinned} label="Cities visited" value={Object.keys(cities).length} tone="good" />
        <Stat icon={Award} label="Nest points" value={inrDigits(points)} sub={`${tier.name} member`} tone="warn" />
      </View>
      {/* .grid.two: one column at this width (auto-fit, minmax(320px, 1fr)) */}
      <View style={{ gap: t.gap }}>
        <Card>
          <H3>Monthly travel spend</H3>
          <BarChart data={months} />
        </Card>
        <Card>
          <H3>Spend by destination</H3>
          <Donut data={pie} />
          {/* .legend: wrapping row, centred, gap 12, .82rem; the swatch 10 x 10, radius 3, margin-right 4 */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
            {pie.map((p, i) => (
              <View key={p.name} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 10, height: 10, borderRadius: 3, marginRight: 4, backgroundColor: COLORS[i % COLORS.length] }} />
                <T style={size(13.12)}>{' ' + p.name}</T>
              </View>
            ))}
          </View>
        </Card>
      </View>
      {/* .card.loyalty: a wrapping row, gap 24, items centred. The text column is flex 1 with a min-content of 150
          (the tiers grid's minmax(150px, 1fr)), so next to the 140 ring it does not fit in 306 and wraps. */}
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
        <Ring value={nextTier ? points - tier.min : 1} max={nextTier ? nextTier.min - tier.min : 1} label={tier.name} sub={`${points} pts`} size={140} />
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 150 }}>
          <H3>Loyalty status</H3>
          <Muted>{nextTier ? `${inrDigits(toNext)} points to ${nextTier.name} — that's about ${inr(toNext * 10)} in bookings.` : 'You have reached the top tier. Enjoy!'}</Muted>
          {/* .tiers: grid auto-fit minmax(150px, 1fr), gap 10, margin-top 10: one column here (2 x 150 + 10 > 306) */}
          <View style={{ gap: 10, marginTop: 10 }}>
            {TIERS.map((x) => (
              <View
                key={x.name}
                style={[
                  { padding: 10, borderRadius: 12, borderWidth: 1, borderColor: t.c.border, opacity: points >= x.min ? 1 : 0.55 },
                  x.name === tier.name ? { borderColor: t.accent, boxShadow: `0 0 0 3px ${t.accentSoft}` } : null,
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, marginRight: 6, backgroundColor: x.color }} />
                  <T style={font('700')}>{x.name}</T>
                </View>
                <T style={[size(12.5), { color: t.c.muted }]}>{x.perk}</T>
              </View>
            ))}
          </View>
        </View>
      </Card>
    </Page>
  );
}
