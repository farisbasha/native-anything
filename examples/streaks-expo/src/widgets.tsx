// lib/core/widgets.dart plus the Material 3 pieces the screens use (Card, large app bar, navigation bar, FAB), sized as Flutter sizes them.
import type { ReactNode } from 'react';
import { Platform, Pressable, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './icons';
import type { IconName } from './icon-paths';
import type { Colors } from './theme';
import { Txt, lineBox, roles } from './type';

/** Card: elevation 0, radius 20, margin 0 (the original's CardTheme). */
export function Card({
  c,
  color,
  style,
  label,
  keepActions,
  children,
}: { c: Colors; color?: string; style?: ViewStyle; label?: string; keepActions?: boolean; children?: ReactNode }) {
  // keepActions (iOS): the card holds its own controls (the week's check circles). Flutter's iOS bridge makes a node with children a
  // container whose first element is the node itself, its label at its frame, followed by each child (SemanticsObjectContainer in
  // SemanticsObject.mm). An accessible React Native view would hide the controls, so the label goes on a first element that fills the card.
  const container = keepActions && Platform.OS === 'ios';
  return (
    <View
      accessible={!container && label !== undefined}
      accessibilityLabel={container ? undefined : label}
      style={[{ backgroundColor: color ?? c.surfaceContainerLow, borderRadius: 20 }, style]}
    >
      {container && label !== undefined && <A11yLabel label={label} />}
      {children}
    </View>
  );
}

/** The first element of a Flutter iOS semantics container: the node's own label over the node's frame (see Card). */
export function A11yLabel({ label, role, onActivate }: { label: string; role?: 'button'; onActivate?: () => void }) {
  return <View accessible accessibilityLabel={label} role={role} onAccessibilityTap={onActivate} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />;
}

/** A titled card used on the Stats and detail pages. */
export function SectionCard({ c, title, label, keepActions, children }: { c: Colors; title: string; label?: string; keepActions?: boolean; children: ReactNode }) {
  return (
    <Card c={c} label={label ?? title} keepActions={keepActions} style={{ padding: 18, alignItems: 'stretch' }}>
      <Txt v="titleMedium" color={c.onSurface} accessible={!keepActions}>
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
    <Card c={c} label={`${value}\n${label}`} style={{ flex: 1, padding: 14, alignItems: 'flex-start' }}>
      <Icon name={icon} color={color} />
      <View style={{ height: 10 }} />
      <Txt v="headlineSmall" color={c.onSurface} weight="800">
        {value}
      </Txt>
      <Txt v="bodySmall" color={c.onSurfaceVariant}>
        {label}
      </Txt>
    </Card>
  );
}

/** Round check button: 34 dp circle, 2 dp border, 6 dp of padding around it. */
export function CheckCircle({ c, checked, color, enabled, onPress }: { c: Colors; checked: boolean; color: string; enabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={enabled ? onPress : undefined}
      style={{ padding: 6 }}
      // The original wraps the circle in Semantics(button: true, checked:, enabled:). On iOS Flutter exposes a checked node as a native
      // switch (FlutterSwitchSemanticsObject in SemanticsObject.mm: UISwitch traits, value "1" or "0"); React Native gives role "switch"
      // with a checked state the same traits and value (RCTViewComponentView.mm). Android keeps its own mapping (proved as it is).
      {...(Platform.OS === 'ios' ? { role: 'switch' as const, accessibilityState: { checked, disabled: !enabled } } : {})}
    >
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
    <View style={{ height: top + 152, backgroundColor: c.surface, justifyContent: 'flex-end', alignItems: 'flex-start', paddingLeft: 16, paddingRight: 16, paddingBottom: 28 }}>
      {/* measured on the Android emulator: the title sits 1 px right and 2 px above Flutter's (Android only, iOS has no hand nudge) */}
      <Txt v="headlineMedium" color={c.onSurface} style={{ transform: Platform.OS === 'android' ? [{ translateX: -1 / 2.625 }, { translateY: 2 / 2.625 }] : [] }}>
        {title}
      </Txt>
    </View>
  );
}


/**
 * Material elevation shadow (PhysicalShape -> Canvas.drawShadow).
 * iOS: Flutter 3.50 draws with Impeller, DlDispatcherBase::drawShadow (impeller/display_list/dl_dispatcher.cc): one gaussian of the shape in
 * shadowColor at alpha x 0.25 (SkShadowUtils' tonal formula keeps black at 0.25), moved down by dpr x elevation, blur radius
 * kLightRadius x dpr x elevation (kLightRadius is the integer 800 / 600 = 1), radius -> sigma = radius / sqrt(3) + 0.5
 * (impeller/geometry/sigma.h). Measured on the platform with a probe app (examples/streaks-expo/probe/shadow, elevations 2, 6 and 12 on
 * the iPhone 16 simulator, not Streaks): alpha 0.25, offset = elevation pt, sigma = elevation / sqrt(3) + 0.5 pt, i.e. the engine behaves
 * as dpr = 1 here (Canvas::drawShadow falls back to 1 when it has no metrics for view 0). React Native draws an iOS boxShadow as a CALayer
 * shadow with shadowRadius = blurRadius / 2 (RCTBoxShadow.mm), hence blurRadius = 2 x sigma.
 * Android: fitted to the original's shadow column on the emulator (one layer: alpha 0.28, 14.5 px down, sigma 11 px, spread -2 px);
 * neither the native `elevation` nor the three kElevationToShadow[6] layers matched. Fitted for elevation 6 only.
 */
export function elevationShadow(elevation: number) {
  if (Platform.OS === 'ios') {
    const sigma = elevation / Math.sqrt(3) + 0.5;
    return { offsetX: 0, offsetY: elevation, blurRadius: 2 * sigma, spreadDistance: 0, color: 'rgba(0,0,0,0.25)' };
  }
  return { offsetX: 0, offsetY: 5.5, blurRadius: 8.3, spreadDistance: -0.8, color: 'rgba(0,0,0,0.28)' };
}

/** FloatingActionButton.extended: 56 dp high, radius 16, 16 dp before the icon, 20 dp after the label, elevation 6. */
export function ExtendedFab({ c, icon, label, onPress }: { c: Colors; icon?: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        height: 56,
        paddingLeft: 16,
        paddingRight: 20,
        borderRadius: 16,
        backgroundColor: c.primaryContainer,
        flexDirection: 'row',
        alignItems: 'center',
        boxShadow: [elevationShadow(6)],
      }}
    >
      {icon && <Icon name={icon} color={c.onPrimaryContainer} />}
      {icon && <View style={{ width: 8 }} />}
      <Txt v="labelLarge" color={c.onPrimaryContainer}>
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
  items,
  index,
  onSelect,
}: {
  c: Colors;
  items: Destination[];
  index: number;
  onSelect: (i: number) => void;
}) {
  // NavigationBar wraps its destinations in SafeArea (material/navigation_bar.dart): the bar is 68 dp plus the bottom inset.
  // Android keeps 0 here: below Android 15 the system strip is reserved by the root layout (measured-on-emulator.md, rule 1).
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === 'ios' ? insets.bottom : 0;
  const labelBox = lineBox(roles.labelMedium.size * roles.labelMedium.height);
  const content = 32 + 4 + labelBox;
  const top = (68 - content) / 2;
  return (
    <View style={{ backgroundColor: c.surfaceContainer, paddingBottom: bottom }}>
      <View style={{ height: 68, flexDirection: 'row' }}>
        {items.map((item, i) => {
          const sel = i === index;
          return (
            <Pressable
              key={item.label}
              onPress={() => onSelect(i)}
              accessibilityLabel={`${item.label}\nTab ${i + 1} of ${items.length}`}
              style={{ flex: 1, alignItems: 'center', paddingTop: top }}
            >
              <View style={{ width: 64, height: 32, borderRadius: 16, backgroundColor: sel ? c.primaryContainer : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={sel ? item.selected : item.icon} color={sel ? c.onSecondaryContainer : c.onSurfaceVariant} />
              </View>
              <View style={{ height: 4 }} />
              <Txt v="labelMedium" color={sel ? c.onSurface : c.onSurfaceVariant}>
                {item.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
