// The two recharts charts of Analytics.jsx, drawn with react-native-svg. recharts 3.11.3 (package-lock of the original) is SVG on the web;
// its geometry here follows recharts' own defaults, not a capture: chart margin 5 on every side, YAxis width 60, XAxis height 30,
// 5 nice ticks, barCategoryGap 10 %, barGap 4, the legend below the plot (absolutely placed, `bottom` = margin.bottom, centred).
// The pack has no rule for charts (PORT-LOG gaps). SVG text is not a React Native Text, so the axis ticks and the pie labels stay out
// of the element tree, as the web's SVG text does; the legend is HTML on the web (ul/li/span) and a Text here.
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { font, normalLine } from '../theme';

const MARGIN = 5;
const LEGEND_FONT = 16; // the legend inherits the body's 16px
const LEGEND_H = normalLine(LEGEND_FONT); // one line of li (inline-block): the 14 px icon is vertical-align: middle inside it

/** recharts' default legend: one centred line; each item a 14 x 14 icon, margin-right 4, then the text in the series colour; margin-right 10. */
function Legend({ items }: { items: { label: string; color: string }[] }) {
  // recharts 3 sorts the legend by its `value` (itemSorter default 'value')
  const sorted = [...items].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <View style={{ position: 'absolute', left: MARGIN, right: MARGIN, bottom: MARGIN, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
      {sorted.map((it) => (
        <View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 10, height: LEGEND_H }}>
          {/* legendType 'rect': path M0,4h32v24h-32z in a 32 viewBox, drawn at 14 x 14 */}
          {/* the icon is an image named "<value> legend icon" in the web tree (fidelity.05: the web's accessible name) */}
          <Svg accessible accessibilityRole="image" accessibilityLabel={`${it.label} legend icon`} width={14} height={14} viewBox="0 0 32 32" style={{ marginRight: 4 }}>
            <Path d="M0,4h32v24h-32z" fill={it.color} />
          </Svg>
          <Text style={font(LEGEND_FONT, 400, it.color)}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** recharts getNiceTickValues for [0, max] with tickCount 5. */
function niceTicks(max: number, count = 5): number[] {
  if (max <= 0) return [0, 1, 2, 3, 4];
  const rough = max / (count - 1);
  const pow = 10 ** Math.floor(Math.log10(rough));
  const steps = [1, 2, 2.5, 5, 10];
  let step = pow;
  for (const s of steps) {
    if (s * pow >= rough) {
      step = s * pow;
      break;
    }
  }
  return Array.from({ length: count }, (_, i) => i * step);
}

export function BarChartView({ data, height }: { data: { month: string; income: number; expenses: number }[]; height: number }) {
  const [width, setWidth] = useState(0);
  const max = Math.max(0, ...data.flatMap((d) => [d.income, d.expenses]));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const left = MARGIN + 60;
  const right = width - MARGIN;
  const plotTop = MARGIN;
  const plotBottom = height - MARGIN - LEGEND_H - 30;
  const plotH = plotBottom - plotTop;
  const band = data.length ? (right - left) / data.length : 0;
  const inner = band * 0.8;
  const barW = (inner - 4) / 2;
  const y = (v: number) => plotBottom - (v / top) * plotH;
  const bar = (x: number, v: number) => {
    const h = plotBottom - y(v);
    const r = Math.min(5, barW / 2, h);
    return `M${x},${plotBottom} V${plotBottom - h + r} Q${x},${plotBottom - h} ${x + r},${plotBottom - h} H${x + barW - r} Q${x + barW},${plotBottom - h} ${x + barW},${plotBottom - h + r} V${plotBottom} Z`;
  };
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line key={`g${t}`} x1={left} x2={right} y1={y(t)} y2={y(t)} stroke="#ccc" strokeDasharray="3 3" />
          ))}
          <Line x1={left} x2={right} y1={plotBottom} y2={plotBottom} stroke="#666" />
          <Line x1={left} x2={left} y1={plotTop} y2={plotBottom} stroke="#666" />
          {ticks.map((t) => (
            <G key={`t${t}`}>
              <Line x1={left - 6} x2={left} y1={y(t)} y2={y(t)} stroke="#666" />
              <SvgText x={left - 8} y={y(t) + 4} fontSize={12} fill="#666" textAnchor="end">
                {String(t)}
              </SvgText>
            </G>
          ))}
          {data.map((d, i) => {
            const x0 = left + i * band + band * 0.1;
            return (
              <G key={d.month}>
                <Path d={bar(x0, d.income)} fill="#16a36a" />
                <Path d={bar(x0 + barW + 4, d.expenses)} fill="#e35b4e" />
                <Line x1={left + i * band + band / 2} x2={left + i * band + band / 2} y1={plotBottom} y2={plotBottom + 6} stroke="#666" />
                <SvgText x={left + i * band + band / 2} y={plotBottom + 20} fontSize={12} fill="#666" textAnchor="middle">
                  {d.month}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      ) : null}
      <Legend
        items={[
          { label: 'Income', color: '#16a36a' },
          { label: 'Expenses', color: '#e35b4e' },
        ]}
      />
    </View>
  );
}

export function PieChartView({ data, colors, height }: { data: { name: string; value: number }[]; colors: string[]; height: number }) {
  const [width, setWidth] = useState(0);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const cx = width / 2; // cx 50 % of the chart (margins are equal on both sides)
  const cy = MARGIN + (height - 2 * MARGIN - LEGEND_H) / 2; // cy 50 % of the area above the legend
  const r = 95; // outerRadius
  const RAD = Math.PI / 180;
  let angle = 0; // startAngle 0, endAngle 360: counter-clockwise from 3 o'clock
  const slices = data.map((d, i) => {
    const sweep = (d.value / total) * 360;
    const a0 = angle;
    const a1 = angle + sweep;
    angle = a1;
    const p = (a: number, rr: number) => [cx + rr * Math.cos(-a * RAD), cy + rr * Math.sin(-a * RAD)] as const;
    const [x0, y0] = p(a0, r);
    const [x1, y1] = p(a1, r);
    const mid = (a0 + a1) / 2;
    const [lx0, ly0] = p(mid, r);
    const [lx1, ly1] = p(mid, r + 20);
    const large = sweep > 180 ? 1 : 0;
    const path = sweep >= 360 ? `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0` : `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large},0 ${x1},${y1} Z`;
    const color = colors[i % colors.length];
    const anchor = lx1 > cx ? 'start' : 'end';
    return { d, path, color, line: [lx0, ly0, lx1, ly1] as const, anchor, label: `${d.name} ${((d.value / total) * 100).toFixed(0)}%` };
  });
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {slices.map((s) => (
            <G key={s.d.name}>
              <Path d={s.path} fill={s.color} stroke="#fff" />
              <Line x1={s.line[0]} y1={s.line[1]} x2={s.line[2]} y2={s.line[3]} stroke={s.color} />
              <SvgText x={s.line[2] + (s.anchor === 'start' ? 4 : -4)} y={s.line[3] + 4} fill={s.color} fontSize={12} textAnchor={s.anchor as 'start' | 'end'}>
                {s.label}
              </SvgText>
            </G>
          ))}
        </Svg>
      ) : null}
      <Legend items={slices.map((s) => ({ label: s.d.name, color: s.color }))} />
    </View>
  );
}
