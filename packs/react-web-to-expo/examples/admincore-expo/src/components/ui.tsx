// The original's shared CSS classes (global.css: .button, .icon-button, .surface, .avatar, .brand-mark) as components.
// Numbers: global.css (and the @media (max-width: 800px) block, which is the phone's), with the rule ids of the pack.
import { Pressable, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { useColors } from '../app/branding';
import { DANGER, RADIUS, W, font } from '../theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';

/** `.surface { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius) }` */
export function useSurface(): ViewStyle {
  const c = useColors();
  return { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: RADIUS };
}

type Variant = 'primary' | 'secondary' | 'danger';

/**
 * `.button`: inline-flex, centred, gap 8, padding 10px 15px, min-height 40, 1px border, radius 8, weight 600, line-height 1.3,
 * white-space nowrap; `.small`: min-height 34, padding 7px 11px, 13px. `.button svg { font-size: 16px }`.
 * A react-router <Link className="button"> is `role="link"` (routing.08); the name is the text (a11y.01, text.05).
 */
export function Button({
  label,
  onPress,
  variant = 'secondary',
  small = false,
  icon,
  iconAfter,
  iconHidden = false,
  disabled = false,
  link = false,
  accessibilityLabel,
  expanded,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  small?: boolean;
  icon?: IconName;
  iconAfter?: IconName;
  /** the original's icon has aria-hidden="true" */
  iconHidden?: boolean;
  disabled?: boolean;
  link?: boolean;
  accessibilityLabel?: string;
  expanded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const fg = variant === 'secondary' ? c.text : variant === 'primary' ? c.onPrimary : '#fff';
  const bg = variant === 'secondary' ? c.surface : variant === 'primary' ? c.accent : DANGER;
  const size = small ? 13 : 14;
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, ...(expanded !== undefined ? { expanded } : {}) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: small ? 7 : 10,
          paddingHorizontal: small ? 11 : 15,
          minHeight: small ? 34 : 40,
          borderWidth: 1,
          borderColor: variant === 'secondary' ? c.border : 'transparent',
          borderRadius: 8,
          backgroundColor: bg,
        },
        disabled && { opacity: 0.48 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={16} color={fg} hidden={iconHidden} />}
      <Text numberOfLines={1} style={{ ...font(size, 1.3), fontWeight: W[600], color: fg }}>
        {label}
      </Text>
      {iconAfter && <Icon name={iconAfter} size={16} color={fg} hidden={iconHidden} />}
    </Pressable>
  );
}

/**
 * `.icon-button`: 36 x 36, 1px transparent border, radius 8, transparent, colour muted; `.icon-button svg { font-size: 18px }`.
 * The icon has no text: the control's name is its aria-label (a11y.02).
 */
export function IconButton({
  label,
  icon,
  onPress,
  size = 36,
  iconSize = 18,
  disabled = false,
  expanded,
  color,
  bordered = false,
  style,
}: {
  label: string;
  icon: IconName;
  onPress?: () => void;
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  expanded?: boolean;
  color?: string;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, ...(expanded !== undefined ? { expanded } : {}) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: bordered ? c.border : 'transparent',
          borderRadius: 8,
          flexShrink: 0,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={color ?? c.muted} />
    </Pressable>
  );
}

/**
 * shared.tsx Avatar: `.avatar` 38 x 38 circle, accent-soft, accent-text, 12px, weight 700, letter-spacing 0.015em (0.18 dp, text.08),
 * aria-hidden (drawn, so it stays a Text; a11y.05).
 */
export function Avatar({ name, size = 38 }: { name: string; size?: number }) {
  const c = useColors();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Text style={{ ...font(12), fontWeight: W[700], letterSpacing: 12 * 0.015, color: c.accentText }}>{initials}</Text>
    </View>
  );
}

/**
 * BrandMark.tsx: `.brand-mark` 38 x 38, radius 11, background var(--brand-bg, #5145cd), colour #fff, font-size 22 (the Feather
 * layers icon at 1em), aria-hidden. No logo is configured, and the name is the default, so the icon is drawn.
 */
export function BrandMark() {
  const c = useColors();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: 38,
        height: 38,
        borderRadius: 11,
        backgroundColor: c.brandBg,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon name="layers" size={22} color="#fff" hidden />
    </View>
  );
}

/**
 * A native checkbox the size the CSS gives it (form.06): unchecked a 1px #767676 border on white, checked filled with
 * `accent-color: var(--accent)` and a white tick. `margin` is the user-agent's 3px 3px 3px 4px unless the CSS sets 0.
 */
export function Checkbox({
  label,
  checked,
  onChange,
  size = 16,
  uaMargin = false,
  disabled = false,
  mixed = false,
}: {
  label: string;
  checked: boolean;
  /** `indeterminate` (aria-checked="mixed"): filled, with a white bar */
  mixed?: boolean;
  onChange: (checked: boolean) => void;
  size?: number;
  uaMargin?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      hitSlop={8}
      style={[
        {
          width: size,
          height: size,
          borderRadius: 2,
          borderWidth: checked || mixed ? 0 : 1,
          borderColor: '#767676',
          backgroundColor: checked || mixed ? c.accent : '#ffffff',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        },
        uaMargin && { marginTop: 3, marginRight: 3, marginBottom: 3, marginLeft: 4 },
        disabled && { opacity: 0.6 },
      ]}
    >
      {checked ? (
        <Icon name="check" size={size - 4} color="#ffffff" hidden />
      ) : mixed ? (
        <Icon name="minus" size={size - 4} color="#ffffff" hidden />
      ) : null}
    </Pressable>
  );
}

/** `h2 { font-size: 16px; line-height: 1.4; font-weight: 650 }` */
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return (
    <Text accessibilityRole="header" style={[{ ...font(16, 1.4), fontWeight: W[650], color: c.text }, style]}>
      {children}
    </Text>
  );
}
