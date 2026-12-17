import Svg, { Path } from 'react-native-svg';
import { type IconName, iconPaths } from './icon-paths';

/** Flutter's Icon: a square box of `size` dp (24 by default) with the glyph filling it. */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {iconPaths[name].map((d, i) => (
        <Path key={i} d={d} fill={color} />
      ))}
    </Svg>
  );
}
