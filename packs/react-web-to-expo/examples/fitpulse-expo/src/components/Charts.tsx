// The original draws its charts with recharts (SVG). No pack rule covers charts; the web tree lists none of their
// marks or tick labels (an SVG chart is not text or a control), and docs/rn-tree.md says drawings are not measured.
// These are small react-native-svg drawings with recharts' defaults (margin 5, a 60 dp Y axis, a 30 dp X axis,
// five "nice" ticks, a dashed 3 3 grid, a band gap of 10 %), so the page has the same parts in the same places.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

const M = 5;
const YW = 60;
const XH = 30;

function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) max = min + 1;
  const raw = (max - min) / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

type Axis = { muted: string; border: string; fontSize: number; unit?: string };

function useWidth() {
  const [w, setW] = useState(0);
  return [w, (e: { nativeEvent: { layout: { width: number } } }) => setW(e.nativeEvent.layout.width)] as const;
}

function Frame({ w, h, ticks, y, labels, x, axis }: { w: number; h: number; ticks: number[]; y: (v: number) => number; labels: string[]; x: (i: number) => number; axis: Axis }) {
  return (
    <G>
      {ticks.map((v) => (
        <G key={v}>
          <Line x1={M + YW} x2={w - M} y1={y(v)} y2={y(v)} stroke={axis.border} strokeDasharray="3 3" />
          <SvgText x={M + YW - 8} y={y(v) + axis.fontSize / 3} fontSize={axis.fontSize} fill={axis.muted} textAnchor="end">
            {`${v}${axis.unit ?? ''}`}
          </SvgText>
        </G>
      ))}
      <Line x1={M + YW} x2={M + YW} y1={M} y2={h - M - XH} stroke={axis.muted} />
      <Line x1={M + YW} x2={w - M} y1={h - M - XH} y2={h - M - XH} stroke={axis.muted} />
      {labels.map((l, i) => (
        <SvgText key={i} x={x(i)} y={h - M - XH + 8 + axis.fontSize} fontSize={axis.fontSize} fill={axis.muted} textAnchor="middle">
          {l}
        </SvgText>
      ))}
    </G>
  );
}

/** Today: <BarChart> of the week's volume, radius 8 8 0 0, the last bar in --accent, the others at 45 %. */
export function BarChart({ data, height, color, faded, axis }: { data: { label: string; value: number; strong: boolean }[]; height: number; color: string; faded: string; axis: Axis }) {
  const [w, onLayout] = useWidth();
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(0, max || 1);
  const top = ticks[ticks.length - 1];
  const plotH = height - 2 * M - XH;
  const y = (v: number) => M + plotH * (1 - v / top);
  const band = (w - 2 * M - YW) / Math.max(1, data.length);
  const x = (i: number) => M + YW + band * (i + 0.5);
  const bw = band * 0.8;
  return (
    <View onLayout={onLayout} style={{ height }}>
      {w ? (
        <Svg width={w} height={height}>
          <Frame w={w} h={height} ticks={ticks} y={y} labels={data.map((d) => d.label)} x={x} axis={axis} />
          {data.map((d, i) => {
            const h = y(0) - y(d.value);
            if (h <= 0) return null;
            const r = Math.min(8, h, bw / 2);
            const x0 = x(i) - bw / 2;
            const y0 = y(d.value);
            const p = `M${x0},${y0 + h} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${y0 + h} Z`;
            return <Path key={i} d={p} fill={d.strong ? color : faded} />;
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/** History: <LineChart> (est. 1RM, 3 wide with dots; top set, dashed 5 4) and Body: <AreaChart> with a goal line. */
export function LineChart({
  labels,
  series,
  height,
  axis,
  pad,
  area,
  reference,
}: {
  labels: string[];
  series: { values: number[]; color: string; width: number; dash?: string; dots?: boolean }[];
  height: number;
  axis: Axis;
  pad: number;
  area?: string;
  reference?: { value: number; color: string };
}) {
  const [w, onLayout] = useWidth();
  const all = series.flatMap((s) => s.values);
  const ticks = all.length ? niceTicks(Math.min(...all) - pad, Math.max(...all) + pad) : [0, 1];
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const plotH = height - 2 * M - XH;
  const y = (v: number) => M + plotH * (1 - (v - lo) / (hi - lo));
  const n = Math.max(1, labels.length - 1);
  const x = (i: number) => M + YW + ((w - 2 * M - YW) * i) / n;
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <View onLayout={onLayout} style={{ height }}>
      {w ? (
        <Svg width={w} height={height}>
          <Defs>
            {area ? (
              <LinearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={area} stopOpacity={0.45} />
                <Stop offset="1" stopColor={area} stopOpacity={0} />
              </LinearGradient>
            ) : null}
          </Defs>
          <Frame w={w} h={height} ticks={ticks} y={y} labels={labels} x={x} axis={axis} />
          {reference && reference.value >= lo && reference.value <= hi ? (
            <Line x1={M + YW} x2={w - M} y1={y(reference.value)} y2={y(reference.value)} stroke={reference.color} strokeDasharray="6 4" />
          ) : null}
          {area && series[0]?.values.length ? (
            <Path d={`${path(series[0].values)} L${x(series[0].values.length - 1)},${y(lo)} L${x(0)},${y(lo)} Z`} fill="url(#wg)" />
          ) : null}
          {series.map((s, k) => (
            <G key={k}>
              <Path d={path(s.values)} stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} fill="none" />
              {s.dots ? s.values.map((v, i) => <Circle key={i} cx={x(i)} cy={y(v)} r={3} stroke={s.color} fill="#ffffff" />) : null}
            </G>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** Body: <PieChart> donut, inner 60, outer 90, padding angle 3, in a 200 x 200 box. */
export function Donut({ values, colors, size = 200 }: { values: number[]; colors: string[]; size?: number }) {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const c = size / 2;
  const pad = 3;
  const avail = 360 - pad * values.length;
  let a0 = 0;
  const pt = (r: number, deg: number) => {
    const rad = (-deg * Math.PI) / 180; // recharts goes counter-clockwise from 0 deg (3 o'clock)
    return `${c + r * Math.cos(rad)},${c + r * Math.sin(rad)}`;
  };
  return (
    <Svg width={size} height={size}>
      {values.map((v, i) => {
        const sweep = (v / total) * avail;
        const s = a0;
        const e = a0 + sweep;
        a0 = e + pad;
        const large = sweep > 180 ? 1 : 0;
        const d = `M${pt(90, s)} A90,90 0 ${large} 0 ${pt(90, e)} L${pt(60, e)} A60,60 0 ${large} 1 ${pt(60, s)} Z`;
        return <Path key={i} d={d} fill={colors[i]} />;
      })}
    </Svg>
  );
}

/** Today's activity rings: viewBox 200, radius 86 - 22 i, stroke 18, a 15 % track and a round-capped arc from 12 o'clock. */
export function Rings({ rings, size }: { rings: { v: number; max: number; color: string }[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {rings.map((r, i) => {
        const rad = 86 - i * 22;
        const c = 2 * Math.PI * rad;
        const pct = Math.min(1, r.v / r.max);
        return (
          <G key={i}>
            <Circle cx="100" cy="100" r={rad} fill="none" stroke={r.color} strokeOpacity={0.15} strokeWidth="18" />
            <Circle
              cx="100"
              cy="100"
              r={rad}
              fill="none"
              stroke={r.color}
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={`${c}`}
              strokeDashoffset={c * (1 - pct)}
              transform="rotate(-90 100 100)"
            />
          </G>
        );
      })}
    </Svg>
  );
}

