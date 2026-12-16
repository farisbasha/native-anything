// lib/core/charts.dart: ProgressRing, Heatmap (both CustomPaint in the original, drawn with react-native-svg here) and MiniBars.
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { type Colors, withAlpha } from './theme';
import { Txt } from './type';

/** A circular progress ring. */
export function ProgressRing({
  progress,
  color,
  track,
  size = 96,
  stroke = 12,
  children,
}: {
  progress: number;
  color: string;
  track: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const len = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {p > 0 && (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={[len * p, len]}
            rotation={-90}
            origin={`${c}, ${c}`}
            fill="none"
          />
        )}
      </Svg>
      <View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}

const GAP = 4;

/** A GitHub-style contribution grid: one list of 7 values (Mon..Sun) per column, 0..1, or negative to leave blank. */
export function Heatmap({
  weeks,
  color,
  empty,
  width,
}: {
  weeks: number[][];
  color: string;
  empty: string;
  width: number;
}) {
  const cell = (width - GAP * (weeks.length - 1)) / weeks.length;
  const height = cell * 7 + GAP * 6;
  const radius = cell * 0.28;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {weeks.flatMap((col, w) =>
        col.map((value, d) =>
          value < 0 ? null : (
            <Rect
              key={`${w}-${d}`}
              x={w * (cell + GAP)}
              y={d * (cell + GAP)}
              width={cell}
              height={cell}
              rx={radius}
              ry={radius}
              fill={value === 0 ? empty : withAlpha(color, 0.25 + 0.75 * Math.min(1, Math.max(0, value)))}
            />
          ),
        ),
      )}
    </Svg>
  );
}

/** Seven vertical bars, one per day. */
export function MiniBars({
  values,
  labels,
  color,
  maxValue,
  c,
  height = 110,
}: {
  values: number[];
  labels: string[];
  color: string;
  maxValue: number;
  c: Colors;
  height?: number;
}) {
  const top = maxValue === 0 ? 1 : maxValue;
  const box = height + 28;
  return (
    <View style={{ height: box, flexDirection: 'row', alignItems: 'flex-end' }}>
      {values.map((v, i) => {
        const bar = 6 + ((height - 6) * v) / top;
        return (
          <View key={labels[i] + i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', height: box, flexDirection: 'column' }}>
            {/* Flutter's Column(mainAxisAlignment: end) grows from the top when its children overflow the box, so the content sits at the bottom otherwise */}
            <View style={{ flex: 1 }} />
            <Txt role="labelSmall" color={c.onSurface}>{`${v}`}</Txt>
            <View style={{ height: 4 }} />
            <View
              style={{
                height: bar,
                alignSelf: 'stretch',
                marginHorizontal: 6,
                borderRadius: 8,
                backgroundColor: i === values.length - 1 ? color : withAlpha(color, 0.35),
              }}
            />
            <View style={{ height: 6 }} />
            <Txt role="labelSmall" color={c.onSurfaceVariant}>
              {labels[i]}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}
