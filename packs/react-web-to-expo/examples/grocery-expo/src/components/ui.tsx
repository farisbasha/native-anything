// The original's design-system classes (.btn, .icon-btn, .badge, .card, .field, inputs, select, checkbox, .empty-state).
// Every number is the source CSS value in dp (1 CSS px = 1 dp, stack.05).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../store';
import { BASE, R, font, normalLine, type Theme } from '../theme';
import { useMeasure, keyOf } from './measure';

// ---------------------------------------------------------------- buttons

export type BtnVariant = 'default' | 'primary' | 'ghost' | 'danger' | 'ghostDanger';

function btnColors(t: Theme, v: BtnVariant, hero: boolean) {
  switch (v) {
    case 'primary':
      return { bg: t.primary, border: t.primary, fg: t.primaryInk };
    case 'danger':
      return { bg: t.danger, border: t.danger, fg: '#fff' };
    case 'ghost':
      return hero
        ? { bg: t.heroGhostBg, border: t.heroGhostBorder, fg: t.heroGhostFg }
        : { bg: t.surface, border: t.borderStrong, fg: t.text };
    case 'ghostDanger':
      // `.btn-ghost.danger` comes after `.orbid-hero-band .btn-ghost` in app.css: its colour and border win, the hero background stays.
      return { bg: hero ? t.heroGhostBg : t.surface, border: t.borderStrong, fg: t.danger };
    default:
      return { bg: t.surface, border: 'transparent', fg: t.text };
  }
}

export interface BtnProps {
  label: string;
  onPress?: () => void;
  variant?: BtnVariant;
  size?: 'md' | 'sm' | 'lg' | 'xs';
  /** An `<a class="btn">` (a react-router Link): role link, and the body's line-height 1.5 instead of the button's `normal`. */
  link?: boolean;
  hero?: boolean;
  disabled?: boolean;
  a11yLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

const BTN_PAD = { md: [9, 15], sm: [5, 11], lg: [12, 18], xs: [3, 8] } as const;
const BTN_SIZE = { md: BASE, sm: 12, lg: 14.5, xs: 11.5 } as const;

export function Btn({ label, onPress, variant = 'default', size = 'md', link, hero, disabled, a11yLabel, style, children }: BtnProps) {
  const t = useTheme();
  const c = btnColors(t, variant, !!hero);
  const [pv, ph] = BTN_PAD[size];
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          columnGap: 7,
          paddingVertical: pv,
          paddingHorizontal: ph,
          borderRadius: R.sm,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.bg,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      <Text style={[font(BTN_SIZE[size], 500, link ? 1.5 : 'normal'), { color: c.fg }]}>{label}</Text>
      {children}
    </Pressable>
  );
}

/** `.icon-btn`: 34 x 34, border-strong, surface, muted, 15 px. The header's menu and theme buttons are 38 x 38 with the pill radius. */
export function IconBtn({
  glyph,
  label,
  onPress,
  size = 34,
  radius = R.sm,
  bg,
  border,
  style,
  glyphLabel,
}: {
  glyph: string;
  label: string;
  onPress?: () => void;
  size?: number;
  radius?: number;
  bg?: string;
  border?: string;
  style?: StyleProp<ViewStyle>;
  /** The glyph's own label, when the original lists the glyph as screen-reader-only text (a11y.06). */
  glyphLabel?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: border ?? t.borderStrong,
          backgroundColor: bg ?? t.surface,
          borderRadius: radius,
        },
        style,
      ]}
    >
      <Text accessibilityLabel={glyphLabel ? glyph : undefined} style={[font(15, 400, 'normal'), { color: t.textMuted }]}>
        {glyph}
      </Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- badges

export type BadgeTone = 'green' | 'amber' | 'rose' | 'gray' | 'blue';

export function Badge({ tone, children, style }: { tone: BadgeTone; children: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const map = {
    green: [t.successLight, t.success],
    amber: [t.warnLight, t.warn],
    rose: [t.dangerLight, t.danger],
    gray: [t.surface2, t.textMuted],
    blue: [t.infoLight, t.info],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 2,
          paddingHorizontal: 10,
          borderRadius: 999,
          backgroundColor: bg,
          ...(tone === 'gray' ? { borderWidth: 1, borderColor: t.border } : {}),
        },
        style,
      ]}
    >
      <Text style={[font(11, 600, 1.55), { color: fg }]}>{children}</Text>
    </View>
  );
}

const STATUS: Record<string, [BadgeTone, string]> = {
  paid: ['green', 'Paid'],
  partial: ['amber', 'Partial'],
  unpaid: ['rose', 'Unpaid'],
};
export const statusLabel = (status: string) => (STATUS[status] || ['gray', status])[1];

/** Dashboard.jsx `StatusBadge`. */
export function StatusBadge({ status }: { status: string }) {
  const [tone, label] = STATUS[status] || ['gray', status];
  return <Badge tone={tone}>{label}</Badge>;
}

/** Badge box width for the auto table: text + padding 10 + 10 (+ the gray badge's 1 + 1 border). */
export const BADGE_TEXT = font(11, 600, 1.55);

// ---------------------------------------------------------------- cards

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          borderRadius: R.card,
          padding: 20,
          shadowColor: '#0b0b0d',
          shadowOpacity: 0.05,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** `.card-head` with its `h3` (serif 22, line-height 1.1, letter-spacing -0.015em) and an optional right side. */
export function CardHead({ title, right, color }: { title: string; right?: ReactNode; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 10, marginBottom: 16 }}>
      <Text accessibilityRole="header" style={[font(22, 400, 1.1, { serif: true, em: -0.015 }), { color: color ?? t.text, flexShrink: 1 }]}>
        {title}
      </Text>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------- form fields

export const LABEL = font(11, 600, 1.5, { em: 0.06, upper: true });

/** `.field`: a column with gap 5; the label is uppercase 11 px 600 muted (form.01). */
export function Field({ label, error, children, style }: { label?: ReactNode; error?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ rowGap: 5 }, style]}>
      {typeof label === 'string' ? <Text style={[LABEL, { color: t.textMuted }]}>{label}</Text> : label}
      {children}
      {error ? <Text style={[font(12), { color: t.danger }]}>{error}</Text> : null}
    </View>
  );
}

/** A label with the red `*` of `.req`, as one Text with a nested span (text.02). */
export function ReqLabel({ text, extra }: { text: string; extra?: 'req' | 'optional' }) {
  const t = useTheme();
  return (
    <Text style={[LABEL, { color: t.textMuted }]}>
      {text}{' '}
      {extra === 'optional' ? <Text style={{ color: t.textMuted }}>(optional)</Text> : <Text style={{ color: t.danger }}>*</Text>}
    </Text>
  );
}

/** `input`: padding 9 12, border 1 border-strong, radius 8, 13.5 px with `line-height: normal`, so 36 high. */
export const INPUT_H = normalLine(BASE) + 9 * 2 + 2;

export interface InputProps {
  value: string;
  onChangeText?: (v: string) => void;
  placeholder?: string;
  label?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'phone-pad' | 'email-address';
  autoFocus?: boolean;
  upper?: boolean;
  style?: StyleProp<TextStyle>;
  multilineRows?: number;
  textAlign?: 'left' | 'center' | 'right';
}

export function Input({ value, onChangeText, placeholder, label, keyboardType, autoFocus, upper, style, multilineRows, textAlign }: InputProps) {
  const t = useTheme();
  const multi = !!multilineRows;
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      // form.07: `input::placeholder { color: var(--text-faint) }`
      placeholderTextColor={t.textFaint}
      accessibilityLabel={label}
      keyboardType={keyboardType}
      autoFocus={autoFocus}
      autoCapitalize={upper ? 'characters' : 'sentences'}
      multiline={multi}
      textAlignVertical={multi ? 'top' : 'center'}
      style={[
        font(BASE, 400, 'normal'),
        {
          color: t.text,
          height: multi ? normalLine(BASE) * (multilineRows ?? 1) + 9 * 2 + 2 : INPUT_H,
          paddingHorizontal: 12,
          paddingTop: multi ? 9 : 0,
          paddingBottom: multi ? 9 : 0,
          borderWidth: 1,
          borderColor: t.borderStrong,
          borderRadius: R.sm,
          backgroundColor: t.surface,
          ...(upper ? { textTransform: 'uppercase' as const } : {}),
          ...(textAlign ? { textAlign } : {}),
        },
        style,
      ]}
    />
  );
}

// ---------------------------------------------------------------- select (form.05, form.10)

export interface Option {
  value: string;
  label: string;
}

/**
 * Chrome's `<select>` height: the input's box plus the 1 px top and bottom internal padding Chromium's default theme adds to a
 * menulist (no pack rule; see PORT-LOG.md, "select height").
 */
export const SELECT_H = INPUT_H + 2;
const SELECT_TEXT = font(BASE, 400, 'normal');

/**
 * A `<select>`: a read-only field that shows the chosen option and opens a list of options when tapped (form.05).
 * `auto`: the width Chrome gives a select sized by its options (form.10): ceil(widest option) + padding 12 + 12 + borders 1 + 1
 * + 20 dp, at least `minWidth`. Otherwise it is as wide as its container (`width: 100%` in app.css).
 */
export function Select({
  value,
  options,
  onChange,
  label,
  auto,
  minWidth = 0,
  extra = 0,
  style,
  onWidth,
}: {
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  label?: string;
  auto?: boolean;
  minWidth?: number;
  /** Added to the auto width: a `width: 100%` select in a shrink-to-fit flex row ends as wide as the row's max-content. */
  extra?: number;
  style?: StyleProp<ViewStyle>;
  onWidth?: (w: number) => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const items = useMemo(() => (auto ? options.map((o) => ({ text: o.label, style: SELECT_TEXT })) : []), [auto, options]);
  const { widths, node, ready } = useMeasure(items);
  let width: number | undefined;
  if (auto && ready) {
    const widest = Math.max(0, ...items.map((it) => widths.get(keyOf(it)) ?? 0));
    width = Math.max(minWidth, Math.ceil(widest) + 24 + 2 + 20) + extra;
  }
  const current = options.find((o) => o.value === value)?.label ?? '';
  useEffect(() => {
    if (width !== undefined) onWidth?.(width);
  }, [width, onWidth]);
  return (
    <View style={[auto ? { width: width ?? minWidth } : null, style]}>
      {node}
      <TextInput
        value={current}
        accessibilityLabel={label}
        showSoftInputOnFocus={false}
        caretHidden
        contextMenuHidden
        onFocus={(e) => {
          (e.currentTarget as unknown as { blur?: () => void })?.blur?.();
          setOpen(true);
        }}
        style={[
          SELECT_TEXT,
          {
            color: t.text,
            height: SELECT_H,
            paddingVertical: 0,
            paddingLeft: 12,
            paddingRight: 32,
            borderWidth: 1,
            borderColor: t.borderStrong,
            borderRadius: R.sm,
            backgroundColor: t.surface,
            opacity: auto && width === undefined ? 0 : 1,
          },
        ]}
      />
      {/* Chrome's drop-down arrow, painted (not a text) */}
      <View pointerEvents="none" style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' }}>
        <Svg width={10} height={6} viewBox="0 0 10 6">
          <Path d="M1 1l4 4 4-4" stroke={t.text} strokeWidth={1.5} fill="none" />
        </Svg>
      </View>
      {open ? (
        <OptionList
          options={options}
          value={value}
          onPick={(v) => {
            setOpen(false);
            if (v !== undefined) onChange(v);
          }}
        />
      ) : null}
    </View>
  );
}

/** The native picker of a select: a list under the field. Not part of any registered state (form.05: the picker is unmeasured). */
function OptionList({ options, value, onPick }: { options: Option[]; value: string; onPick: (v?: string) => void }) {
  const t = useTheme();
  return (
    <View
      style={{
        position: 'absolute',
        top: SELECT_H + 2,
        left: 0,
        minWidth: '100%',
        zIndex: 50,
        elevation: 8,
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.borderStrong,
        borderRadius: R.sm,
        paddingVertical: 4,
      }}
    >
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="button"
          accessibilityLabel={o.label}
          onPress={() => onPick(o.value)}
          style={{ paddingVertical: 6, paddingHorizontal: 12, backgroundColor: o.value === value ? t.surface2 : undefined }}
        >
          <Text style={[SELECT_TEXT, { color: t.text }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- checkbox (form.06)

/**
 * `<label class="checkbox"><input type="checkbox"/> text</label>`: inline-flex, gap 7, muted, nowrap. The box is Chrome's
 * 13 x 13 with `margin: 0` (`.checkbox input { margin: 0 }`), `accent-color: var(--accent)` when ticked. The box carries the
 * role, state and name; the text is its own Text beside it (form.06).
 */
export function Checkbox({
  checked,
  onChange,
  label,
  style,
  textStyle,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', columnGap: 7 }, style]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        hitSlop={8}
        style={{
          width: 13,
          height: 13,
          borderRadius: 2,
          borderWidth: checked ? 0 : 1,
          borderColor: '#767676',
          backgroundColor: checked ? t.accent : '#ffffff',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? (
          <Svg width={9} height={9} viewBox="0 0 10 10">
            <Path d="M1.5 5.2l2.4 2.4L8.6 2.6" stroke="#fff" strokeWidth={1.8} fill="none" />
          </Svg>
        ) : null}
      </Pressable>
      <Text numberOfLines={1} style={[font(BASE), { color: t.textMuted }, textStyle]}>
        {label}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------- empty state

/** `.empty-state`: centred, padding 48 20, muted; icon 38 px; h3 serif 24 (margin 0 0 6); p margin 0 0 16. */
export function EmptyState({ icon = '🗂️', title, message, action }: { icon?: string; title?: string; message?: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ paddingVertical: 48, paddingHorizontal: 20, alignItems: 'center' }}>
      <Text style={[font(38), { color: t.textMuted, marginBottom: 10, textAlign: 'center' }]}>{icon}</Text>
      {title ? (
        <Text accessibilityRole="header" style={[font(24, 400, 1.5, { serif: true }), { color: t.text, marginBottom: 6, textAlign: 'center' }]}>
          {title}
        </Text>
      ) : null}
      {message ? <Text style={[font(BASE), { color: t.textMuted, marginBottom: 16, textAlign: 'center' }]}>{message}</Text> : null}
      {action}
    </View>
  );
}

/** `.link`: accent colour, weight 500 (an inline `<a>` in text: role link). */
export function TextLink({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return (
    <Text accessibilityRole="link" onPress={onPress} style={[font(BASE, 500), { color: t.accent }, style]}>
      {label}
    </Text>
  );
}
