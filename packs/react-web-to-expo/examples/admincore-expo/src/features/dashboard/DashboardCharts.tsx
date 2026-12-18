// Port of src/features/dashboard/DashboardCharts.tsx. chart.js draws on a <canvas role="img" aria-label="…">; there is no
// chart.js for React Native and the pack has no rule for a canvas (PORT-LOG.md, gaps), so the two charts are drawn with
// react-native-svg from the same data and the same options (colours from components/charts/palette.ts, a bar per day, integer
// y ticks from 0 with a suggested max of 2, at most 6 or 7 x labels; a doughnut with a 76 % cutout and 5 dp of padding).
// The <svg> carries the canvas's accessible name, and is an image like the canvas. Tooltips and the entry animation are not
// ported (hover; determinism.04).
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useWorkspace } from '../../app/context';
import { useBranding, useColors } from '../../app/branding';
import { groupUsersByJoinDate } from '../../core/analytics';
import type { JoinPeriod } from '../../core/analytics';
import type { User } from '../../core/model';
import { chartPaletteFor } from '../../components/charts/palette';
import { H2, useSurface } from '../../components/ui';
import { cellWidths, distribute, specsOf, useTextWidths } from '../../components/data/autoTable';
import type { CellContent } from '../../components/data/autoTable';
import { formatMonthDay, formatNumber, formatPercent } from '../../format';
import { W, font } from '../../theme';

/** `.panel { padding: 21px }`, 17 at the phone width; `.chart-heading`: row, wrap, space-between, centred, gap 12, margin-bottom 16 */
const PANEL = 17;

function BarChart({
  labels,
  values,
  maxTicks,
  name,
  palette,
}: {
  labels: string[];
  values: number[];
  maxTicks: number;
  name: string;
  palette: ReturnType<typeof chartPaletteFor>;
}) {
  const [width, setWidth] = useState(0);
  // `.bar-frame { height: 190px }` at the phone width, the full width of the panel
  const height = 190;
  const top = Math.max(2, ...values);
  const step = top <= 10 ? 1 : Math.ceil(top / 10);
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  // chart.js defaults: 12px tick labels, the y labels right-aligned left of the plot, the x labels below it
  const left = 22;
  const bottom = 24;
  const plotTop = 8;
  const plotW = Math.max(0, width - left);
  const plotH = height - bottom - plotTop;
  const y = (v: number) => plotTop + plotH - (v / ticks[ticks.length - 1]) * plotH;
  const slot = labels.length ? plotW / labels.length : 0;
  // bar: categoryPercentage 0.8 x barPercentage 0.9 of the slot, at most maxBarThickness 30, radius 3
  const bar = Math.min(30, slot * 0.8 * 0.9);
  const every = Math.ceil(labels.length / maxTicks);
  return (
    <View style={{ height, width: '100%' }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={height} accessibilityRole="image" accessibilityLabel={name}>
          {ticks.map((v) => (
            <G key={v}>
              <Line x1={left} x2={width} y1={y(v)} y2={y(v)} stroke={palette.grid} strokeWidth={1} />
              <SvgText x={left - 8} y={y(v) + 4} fontSize={12} fill={palette.muted} textAnchor="end">
                {String(v)}
              </SvgText>
            </G>
          ))}
          {values.map((v, i) =>
            v > 0 ? (
              <Rect
                key={i}
                x={left + slot * i + (slot - bar) / 2}
                y={y(v)}
                width={bar}
                height={y(0) - y(v)}
                rx={3}
                fill={palette.primary}
              />
            ) : null,
          )}
          {labels.map((label, i) =>
            i % every === 0 ? (
              <SvgText
                key={label + i}
                x={left + slot * i + slot / 2}
                y={height - 6}
                fontSize={12}
                fill={palette.muted}
                textAnchor="middle"
              >
                {label}
              </SvgText>
            ) : null,
          )}
        </Svg>
      )}
    </View>
  );
}

function arc(cx: number, cy: number, r: number, inner: number, from: number, to: number): string {
  const p = (radius: number, angle: number) => [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  const large = to - from > Math.PI ? 1 : 0;
  const [x1, y1] = p(r, from);
  const [x2, y2] = p(r, to);
  const [x3, y3] = p(inner, to);
  const [x4, y4] = p(inner, from);
  return `M${x1} ${y1}A${r} ${r} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${inner} ${inner} 0 ${large} 0 ${x4} ${y4}Z`;
}

/**
 * `.chart-data` (a closed <details>): margin-top 14, 12px, muted; the <summary> with its disclosure triangle. Open, it shows the
 * data as a table in `.chart-data-scroll` (max-height 220, margin-top 10; cells padding 7px 10px, 12px; `th` 650 on surface-alt).
 */
function ChartData({ title, rows }: { title: string; rows: [string, string][] }) {
  const { t } = useWorkspace();
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const contents: CellContent[][] = useMemo(
    () =>
      [0, 1].map((col) => [
        { parts: [{ spec: { text: col === 0 ? t('joined') : t('users'), fontSize: 12, fontWeight: W[650] }, wrap: 'nowrap' }] },
        ...rows.map((row) => ({ parts: [{ spec: { text: row[col], fontSize: 12, fontWeight: W[400] }, wrap: 'words' }] }) as CellContent),
      ]),
    [rows, t],
  );
  const { widths, measurer } = useTextWidths(useMemo(() => (open ? specsOf(contents.flat()) : []), [open, contents]));
  const columns =
    widths && width
      ? distribute(
          contents.map((cells) => {
            const each = cells.map((cell) => cellWidths(cell, widths));
            return { min: Math.max(...each.map((w) => w.min)) + 20, max: Math.max(...each.map((w) => w.max)) + 20 };
          }),
          width,
        )
      : null;
  const cell = (w: number) => ({ width: w, paddingVertical: 7, paddingHorizontal: 10 });
  return (
    <View style={{ marginTop: 14 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {measurer}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('viewChartData')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' }}
      >
        {/* the ::marker disclosure triangle (closed: pointing right, open: down), drawn with borders */}
        <View
          style={{
            width: 0,
            height: 0,
            marginRight: 6,
            borderStyle: 'solid',
            ...(open
              ? { borderLeftWidth: 4, borderRightWidth: 4, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: c.muted }
              : { borderTopWidth: 4, borderBottomWidth: 4, borderLeftWidth: 7, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: c.muted }),
          }}
        />
        <Text style={{ ...font(12), color: c.muted }}>{t('viewChartData')}</Text>
      </Pressable>
      {open && columns && (
        <ScrollView nestedScrollEnabled style={{ maxHeight: 220, marginTop: 10 }} accessibilityLabel={title}>
          <View style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <View style={cell(columns[0])}>
              <Text style={{ ...font(12), fontWeight: W[650], color: c.muted }}>{t('joined')}</Text>
            </View>
            <View style={cell(columns[1])}>
              <Text style={{ ...font(12), fontWeight: W[650], color: c.muted }}>{t('users')}</Text>
            </View>
          </View>
          {rows.map(([label, count], index) => (
            <View
              key={label + index}
              style={{
                flexDirection: 'row',
                borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                borderBottomColor: c.border,
              }}
            >
              <View style={cell(columns[0])}>
                <Text style={{ ...font(12), color: c.muted }}>{label}</Text>
              </View>
              <View style={cell(columns[1])}>
                <Text style={{ ...font(12), color: c.muted }}>{count}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

export function JoinedAccountsChart({ users }: { users: readonly User[] }) {
  const { t, locale, resolvedTheme } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const [days, setDays] = useState<JoinPeriod>(30);
  const { accent } = useBranding();
  const palette = useMemo(() => chartPaletteFor(resolvedTheme, accent), [resolvedTheme, accent]);
  const buckets = useMemo(() => groupUsersByJoinDate(users, days), [users, days]);
  const labels = useMemo(() => buckets.map(({ date }) => formatMonthDay(locale, date)), [buckets, locale]);
  const values = useMemo(() => buckets.map(({ count }) => count), [buckets]);
  const total = values.reduce((sum, value) => sum + value, 0);
  const title = t('joinedAccounts');
  const rows = useMemo(
    () => buckets.map(({ count }, index) => [labels[index], formatNumber(locale, count)] as [string, string]),
    [buckets, labels, locale],
  );
  return (
    <View style={[surface, { padding: PANEL }]}>
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}
      >
        <H2 style={{ flexShrink: 1 }}>{title}</H2>
        {/* `.period-control`: inline-flex, padding 3, gap 3, 1px border, radius 8, surface-alt */}
        <View
          style={{
            flexDirection: 'row',
            padding: 3,
            gap: 3,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 8,
            backgroundColor: c.surfaceAlt,
          }}
        >
          {([7, 30] as const).map((period) => {
            const on = days === period;
            return (
              // button: 1px transparent border, radius 5, muted, padding 5px 10px, 12px, nowrap, min-height 30;
              // [aria-pressed='true']: surface, text colour, border colour, 600. React Native has no pressed state (PORT-LOG.md).
              <Pressable
                key={period}
                accessibilityRole="button"
                accessibilityLabel={t(period === 7 ? 'last7Days' : 'last30Days')}
                onPress={() => setDays(period)}
                style={{
                  borderWidth: 1,
                  borderColor: on ? c.border : 'transparent',
                  borderRadius: 5,
                  backgroundColor: on ? c.surface : 'transparent',
                  paddingVertical: 5,
                  paddingHorizontal: 10,
                  minHeight: 30,
                  justifyContent: 'center',
                }}
              >
                <Text numberOfLines={1} style={{ ...font(12), color: on ? c.text : c.muted, fontWeight: on ? W[600] : W[400] }}>
                  {t(period === 7 ? 'last7Days' : 'last30Days')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {/* `.chart-summary`: row, baseline, wrap, gap 8, margin-bottom 16; strong 28px / 700 / line-height 1.1, tabular figures */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <Text style={{ ...font(28, 1.1), fontWeight: W[700], color: c.text, fontVariant: ['tabular-nums'] }}>
          {formatNumber(locale, total)}
        </Text>
        <Text style={{ ...font(12), color: c.muted }}>{t('currentAccountsInPeriod')}</Text>
      </View>
      <BarChart
        labels={labels}
        values={values}
        maxTicks={days === 7 ? 7 : 6}
        palette={palette}
        name={`${title}: ${formatNumber(locale, total)}. ${t(days === 7 ? 'last7Days' : 'last30Days')}`}
      />
      <ChartData title={title} rows={rows} />
    </View>
  );
}

export function UserRolesChart({ administrators, viewers }: { administrators: number; viewers: number }) {
  const { t, locale, resolvedTheme } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const { accent } = useBranding();
  const palette = useMemo(() => chartPaletteFor(resolvedTheme, accent), [resolvedTheme, accent]);
  const total = administrators + viewers;
  const labels = [t('admin'), t('viewer')];
  // `.doughnut-frame`: min(100%, 184px) square at the phone width; chart.js layout padding 5, cutout 76 %, from 12 o'clock
  const size = 184;
  const r = size / 2 - 5;
  const inner = r * 0.76;
  const start = -Math.PI / 2;
  const split = total ? start + (administrators / total) * Math.PI * 2 : start;
  return (
    <View style={[surface, { padding: PANEL }]}>
      <View style={{ marginBottom: 16 }}>
        <H2>{t('userComposition')}</H2>
      </View>
      {/* `.roles-visual`: grid, items centred, gap 20, padding-top 8 */}
      <View style={{ alignItems: 'center', gap: 20, paddingTop: 8 }}>
        <View style={{ width: size, height: size }}>
          {total > 0 ? (
            <Svg
              width={size}
              height={size}
              accessibilityRole="image"
              accessibilityLabel={`${labels[0]}: ${formatNumber(locale, administrators)}, ${labels[1]}: ${formatNumber(locale, viewers)}`}
            >
              {administrators > 0 && (
                <Path
                  d={administrators === total ? arc(size / 2, size / 2, r, inner, start, start + Math.PI * 2 - 1e-4) : arc(size / 2, size / 2, r, inner, start, split)}
                  fill={palette.primary}
                />
              )}
              {viewers > 0 && (
                <Path
                  d={viewers === total ? arc(size / 2, size / 2, r, inner, start, start + Math.PI * 2 - 1e-4) : arc(size / 2, size / 2, r, inner, split, start + Math.PI * 2)}
                  fill={palette.secondary}
                />
              )}
            </Svg>
          ) : (
            // `.empty-ring`: inset 5, a 24px border ring in the border colour, aria-hidden
            <View
              importantForAccessibility="no-hide-descendants"
              style={{ position: 'absolute', top: 5, left: 5, right: 5, bottom: 5, borderWidth: 24, borderColor: c.border, borderRadius: size }}
            />
          )}
          {/* `.doughnut-center` (aria-hidden): inset 0, centred; strong 32px / 1.15 / tabular, span 12px muted */}
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ ...font(32, 1.15), fontWeight: W[700], color: c.text, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
              {formatNumber(locale, total)}
            </Text>
            <Text style={{ ...font(12), color: c.muted, textAlign: 'center' }}>{t('users')}</Text>
          </View>
        </View>
        {/* `.chart-legend` (dl): width min(100%, 310px), gap 10; a row per role: space-between, centred, gap 12, 13px.
            dt: swatch 9 x 9 radius 2 and the label, gap 8; dd: 650, nowrap, "3 " then the muted 400 span "· 25%" (text.02) */}
        <View style={{ width: '100%', maxWidth: 310, gap: 10 }}>
          {[administrators, viewers].map((value, index) => (
            <View
              key={labels[index]}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                <View
                  style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: index === 1 ? c.chartSecondary : c.accent }}
                />
                <Text style={{ ...font(13), color: c.text }}>{labels[index]}</Text>
              </View>
              <Text numberOfLines={1} style={{ ...font(13), fontWeight: W[650], color: c.text }}>
                {formatNumber(locale, value)}{' '}
                <Text style={{ fontWeight: W[400], color: c.muted }}>· {formatPercent(locale, total ? value / total : 0)}</Text>
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
