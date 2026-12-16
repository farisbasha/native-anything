// lib/core/widgets.dart plus the Material 3 pieces the screens use (Card, large app bar, navigation bar, FAB), sized as Flutter sizes them.
import type { ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import { Icon } from './icons';
import type { IconName } from './icon-paths';
import type { Colors } from './theme';
import { Txt, lineBox, roles } from './type';

/** Card: elevation 0, radius 20, margin 0 (the original's CardTheme). */
export function Card({ c, color, style, children }: { c: Colors; color?: string; style?: ViewStyle; children?: ReactNode }) {
  return <View style={[{ backgroundColor: color ?? c.surfaceContainerLow, borderRadius: 20 }, style]}>{children}</View>;
}

/** A titled card used on the Stats and detail pages. */
export function SectionCard({ c, title, children }: { c: Colors; title: string; children: ReactNode }) {
  return (
    <Card c={c} style={{ padding: 18, alignItems: 'stretch' }}>
      <Txt role="titleMedium" color={c.onSurface}>
        {title}
      </Txt>
      <View style={{ height: 14 }} />
      {children}
    </Card>
  );
}

/** A big number with a caption, e.g. "12" / "Day streak". */
export function StatTile({ c, value, label, icon, color }: { c: Colors; value: string; label: string; icon: IconName; color: string }) {
  return (
    <Card c={c} style={{ flex: 1, padding: 14, alignItems: 'flex-start' }}>
      <Icon name={icon} color={color} />
      <View style={{ height: 10 }} />
      <Txt role="headlineSmall" color={c.onSurface} weight="800">
        {value}
      </Txt>
      <Txt role="bodySmall" color={c.onSurfaceVariant}>
        {label}
      </Txt>
    </Card>
  );
}

/** Round check button: 34 dp circle, 2 dp border, 6 dp of padding around it. */
export function CheckCircle({ c, checked, color, enabled, onPress }: { c: Colors; checked: boolean; color: string; enabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={enabled ? onPress : undefined} accessibilityRole="button" style={{ padding: 6 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          borderWidth: 2,
          borderColor: checked ? color : c.outlineVariant,
          backgroundColor: checked ? color : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked && <Icon name="check_rounded" size={20} color="#FFFFFF" />}
      </View>
    </Pressable>
  );
}

/** SliverAppBar.large at rest: 152 dp below the status bar, headlineMedium title 16 dp from the left and 28 dp above the bottom. */
export function LargeAppBar({ c, top, title }: { c: Colors; top: number; title: string }) {
  return (
    <View style={{ height: top + 152, backgroundColor: c.surface, justifyContent: 'flex-end', paddingLeft: 16, paddingRight: 16, paddingBottom: 28 }}>
      <Txt role="headlineMedium" color={c.onSurface}>
        {title}
      </Txt>
    </View>
  );
}

const barElevation6 = [
  { offsetX: 0, offsetY: 3, blurRadius: 5, spreadDistance: -1, color: 'rgba(0,0,0,0.2)' },
  { offsetX: 0, offsetY: 6, blurRadius: 10, spreadDistance: 0, color: 'rgba(0,0,0,0.14)' },
  { offsetX: 0, offsetY: 1, blurRadius: 18, spreadDistance: 0, color: 'rgba(0,0,0,0.12)' },
];

/** FloatingActionButton.extended: 56 dp high, radius 16, 16 dp before the icon, 20 dp after the label, elevation 6. */
export function ExtendedFab({ c, icon, label, onPress }: { c: Colors; icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        height: 56,
        paddingLeft: 16,
        paddingRight: 20,
        borderRadius: 16,
        backgroundColor: c.primaryContainer,
        flexDirection: 'row',
        alignItems: 'center',
        boxShadow: barElevation6,
      }}
    >
      <Icon name={icon} color={c.onPrimaryContainer} />
      <View style={{ width: 8 }} />
      <Txt role="labelLarge" color={c.onPrimaryContainer}>
        {label}
      </Txt>
    </Pressable>
  );
}

export interface Destination {
  label: string;
  icon: IconName;
  selected: IconName;
}

/** NavigationBar (Material 3): 68 dp plus the bottom inset, 64x32 indicator pill, label 4 dp below the icon. */
export function NavigationBar({
  c,
  bottomInset,
  items,
  index,
  onSelect,
}: {
  c: Colors;
  bottomInset: number;
  items: Destination[];
  index: number;
  onSelect: (i: number) => void;
}) {
  const labelBox = lineBox(roles.labelMedium.size * roles.labelMedium.height);
  const content = 32 + 4 + labelBox;
  const top = (68 - content) / 2;
  return (
    <View style={{ backgroundColor: c.surfaceContainer, paddingBottom: bottomInset }}>
      <View style={{ height: 68, flexDirection: 'row' }}>
        {items.map((item, i) => {
          const sel = i === index;
          return (
            <Pressable
              key={item.label}
              onPress={() => onSelect(i)}
              accessibilityRole="button"
              style={{ flex: 1, alignItems: 'center', paddingTop: top }}
            >
              <View style={{ width: 64, height: 32, borderRadius: 16, backgroundColor: sel ? c.primaryContainer : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={sel ? item.selected : item.icon} color={sel ? c.onSecondaryContainer : c.onSurfaceVariant} />
              </View>
              <View style={{ height: 4 }} />
              <Txt role="labelMedium" color={sel ? c.onSurface : c.onSurfaceVariant}>
                {item.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
