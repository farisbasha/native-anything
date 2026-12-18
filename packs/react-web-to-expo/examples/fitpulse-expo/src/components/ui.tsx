// Port of src/components/ui.jsx and the shared classes of src/base.css (.card, .btn, .badge, .chip, .icon-btn, inputs,
// .modal, .progress, .ring, .stat, .empty). Numbers are the CSS values in dp (stack.05); rem = 16, --radius = 14,
// --pad = 22, --gap = 18 (their compact values come from theme.tsx).
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { BUTTON_FONT, font, mix, useT, type Tokens } from '../lib/theme';
import { inNum } from '../lib/format';

/* ---------- overlays: what the web draws with position: fixed (stack.09, routing "Modal hides the page") ---------- */

type HostSet = (id: string, node: ReactNode | null) => void;
const HostCtx = createContext<HostSet | null>(null);

/** Draws the overlays of the screens below it over the whole app area, as `position: fixed` does on the web. */
export function OverlayHost({ children }: { children: ReactNode }) {
  const [nodes, setNodes] = useState<Record<string, ReactNode>>({});
  const set = useCallback<HostSet>(
    (id, node) =>
      setNodes((n) => {
        const c = { ...n };
        if (node == null) delete c[id];
        else c[id] = node;
        return c;
      }),
    [],
  );
  return (
    <HostCtx.Provider value={set}>
      {children}
      {Object.entries(nodes).map(([k, v]) => (
        <Fragment key={k}>{v}</Fragment>
      ))}
    </HostCtx.Provider>
  );
}

export function Portal({ children }: { children: ReactNode }) {
  const set = useContext(HostCtx);
  const id = useId();
  useLayoutEffect(() => {
    set?.(id, children);
  });
  useEffect(() => () => set?.(id, null), [id, set]);
  return set ? null : <>{children}</>;
}

/* ---------- type ---------- */

type TProps = { children?: ReactNode; style?: StyleProp<TextStyle> };
/** h1 at the phone width: 1.4rem (the max-width: 860px rule), bold, line-height 1.2, letter-spacing -0.01em, margin 0 0 6. */
export function H1({ children, style }: TProps) {
  const t = useT();
  return (
    <Text accessibilityRole="header" style={[font(22.4, 700, 1.2, -0.01), { color: t.text, marginBottom: 6 }, style]}>
      {children}
    </Text>
  );
}
/** h2: the UA size 1.5em of 15 = 22.5, bold, line-height 1.2. */
export function H2({ children, style }: TProps) {
  const t = useT();
  return (
    <Text accessibilityRole="header" style={[font(22.5, 700, 1.2, -0.01), { color: t.text, marginBottom: 6 }, style]}>
      {children}
    </Text>
  );
}
/** h3: 1.05rem, bold, line-height 1.2, margin 0 0 6. */
export function H3({ children, style }: TProps) {
  const t = useT();
  return (
    <Text accessibilityRole="header" style={[font(16.8, 700, 1.2, -0.01), { color: t.text, marginBottom: 6 }, style]}>
      {children}
    </Text>
  );
}
/** p.muted: 15 / 1.5 in --muted, margin 0 0 8. */
export function Muted({ children, style, small }: TProps & { small?: boolean }) {
  const t = useT();
  return <Text style={[font(small ? 13.6 : 15), { color: t.muted, marginBottom: 8 }, style]}>{children}</Text>;
}
/** <label>: .85rem, 600, --muted. */
export function Label({ children, style }: TProps) {
  const t = useT();
  return <Text style={[font(13.6, 600), { color: t.muted, alignSelf: 'flex-start' }, style]}>{children}</Text>;
}

/* ---------- surfaces ---------- */

export function Card({ children, style, pad }: { children?: ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) {
  const t = useT();
  return (
    <View
      style={[
        { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: t.radius, padding: pad ?? t.pad },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A `linear-gradient(<angle>, a, b)` box. The angle maps to start/end points of the unit square. */
export function Gradient({ colors, angle = 135, style, children }: { colors: [string, string, ...string[]]; angle?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const r = ((angle - 90) * Math.PI) / 180;
  const dx = Math.cos(r) / 2;
  const dy = Math.sin(r) / 2;
  return (
    <LinearGradient colors={colors} start={{ x: 0.5 - dx, y: 0.5 - dy }} end={{ x: 0.5 + dx, y: 0.5 + dy }} style={style}>
      {children}
    </LinearGradient>
  );
}

/* ---------- controls ---------- */

export type BtnKind = 'default' | 'primary' | 'soft' | 'ghost' | 'danger' | 'good';
function btnColors(t: Tokens, kind: BtnKind) {
  switch (kind) {
    case 'primary':
      return { bg: undefined, fg: '#ffffff', border: 'transparent' };
    case 'soft':
      return { bg: t.accentSoft, fg: t.accent, border: 'transparent' };
    case 'ghost':
      return { bg: 'transparent', fg: t.text, border: t.border };
    case 'danger':
      return { bg: mix(t.bad, 14, 'transparent'), fg: t.bad, border: 'transparent' };
    case 'good':
      return { bg: mix(t.good, 16, 'transparent'), fg: t.good, border: 'transparent' };
    default:
      return { bg: t.surface2, fg: t.text, border: 'transparent' };
  }
}

/**
 * .btn: inline-flex, centred, gap 8, 1 px border, radius --radius * .7, padding 10 16, 15 px 600 (font: inherit);
 * .sm: padding 6 10, .85rem; .block: full width. `icon` gets the text colour (currentColor). The accessible name is
 * the text without the aria-hidden-less svg (a11y.02).
 */
export function Btn({
  kind = 'default',
  sm,
  block,
  icon: Icon,
  label,
  onPress,
  disabled,
  style,
  children,
  link,
}: {
  link?: boolean;
  kind?: BtnKind;
  sm?: boolean;
  block?: boolean;
  icon?: React.ComponentType<{ size?: number; color?: string }>;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const t = useT();
  const c = btnColors(t, kind);
  const box: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: t.radius * 0.7,
    paddingVertical: sm ? 6 : 10,
    paddingHorizontal: sm ? 10 : 16,
    opacity: disabled ? 0.6 : 1,
    overflow: 'hidden',
  };
  const inner = (
    <>
      {Icon ? <Icon size={sm ? 14 : 16} color={c.fg} /> : null}
      {children ?? <Text style={[font(sm ? 13.6 : 15, 600), { color: c.fg }]}>{label}</Text>}
    </>
  );
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={[{ alignSelf: block ? 'stretch' : 'flex-start' }, style]}
    >
      {kind === 'primary' ? (
        <Gradient colors={[t.accent, t.accent2]} style={box}>
          {inner}
        </Gradient>
      ) : (
        <View style={[box, { backgroundColor: c.bg }]}>{inner}</View>
      )}
    </Pressable>
  );
}

/** .icon-btn: 36 x 36, radius 10, transparent, the icon centred. */
export function IconButton({ label, onPress, children, style }: { label?: string; onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? ''}
      onPress={onPress}
      style={[{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      {children}
    </Pressable>
  );
}

export type Tone = 'accent' | 'good' | 'warn' | 'bad' | 'info';
/** .badge and its tones (base.css): padding 3 9, pill, .75rem 700, text-transform: capitalize (text.07). */
export function Badge({ children, tone = 'accent', style }: { children: ReactNode; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const c = {
    accent: [t.accentSoft, t.accent],
    good: [mix(t.good, 15, 'transparent'), t.good],
    warn: [mix(t.warn, 18, 'transparent'), mix(t.warn, 80, t.text)],
    bad: [mix(t.bad, 14, 'transparent'), t.bad],
    info: [mix(t.info, 14, 'transparent'), t.info],
  }[tone];
  return (
    <View style={[{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: c[0] }, style]}>
      <Text style={[font(12, 700), { color: c[1], textTransform: 'capitalize' }]}>{children}</Text>
    </View>
  );
}

/** .chip: 1 px border, --surface, padding 7 14, pill, .88rem 600; .active: --accent filled, white text. */
export function Chip({ label, active, onPress, small, children }: { label: string; active?: boolean; onPress?: () => void; small?: boolean; children?: ReactNode }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderColor: active ? t.accent : t.border,
        backgroundColor: active ? t.accent : t.surface,
        paddingVertical: small ? 3 : 7,
        paddingHorizontal: small ? 10 : 14,
        borderRadius: 999,
      }}
    >
      {children ?? <Text style={[font(small ? 12.48 : 14.08, 600), { color: active ? '#ffffff' : t.text }]}>{label}</Text>}
    </Pressable>
  );
}

/* ---------- fields ---------- */

/** No ::placeholder rule in the source: Chrome's default placeholder colour (form.07). */
export const PLACEHOLDER = '#757575';

/**
 * input: width 100%, font inherit (15 / 1.5), --surface2, 1 px --border, radius --radius * .7, padding 10 12.
 * .input-icon: the icon absolute at left 12 in --muted, the field padded 36 on the left; a trailing .icon-btn at right 4.
 */
export function Field({
  value,
  onChangeText,
  placeholder,
  label,
  icon: Icon,
  secure,
  trailing,
  keyboardType,
  editable = true,
  autoFocus,
  onSubmitEditing,
  style,
  inputStyle,
}: {
  value: string;
  onChangeText?: (v: string) => void;
  placeholder?: string;
  label?: string;
  icon?: React.ComponentType<{ size?: number; color?: string }>;
  secure?: boolean;
  trailing?: ReactNode;
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'decimal-pad';
  editable?: boolean;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const t = useT();
  return (
    <View style={[{ justifyContent: 'center' }, style]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={PLACEHOLDER}
        accessibilityLabel={label ?? placeholder ?? ''}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        editable={editable}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={onSubmitEditing}
        style={[
          font(15),
          {
            color: t.text,
            backgroundColor: t.surface2,
            borderWidth: 1,
            borderColor: t.border,
            borderRadius: t.radius * 0.7,
            paddingVertical: 10,
            paddingLeft: Icon ? 36 : 12,
            paddingRight: trailing ? 44 : 12,
            includeFontPadding: false,
          },
          inputStyle,
        ]}
      />
      {Icon ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 12 }}>
          <Icon size={16} color={t.muted} />
        </View>
      ) : null}
      {trailing ? <View style={{ position: 'absolute', right: 4 }}>{trailing}</View> : null}
    </View>
  );
}

/**
 * <label class="check"><input type="checkbox"> text</label>: form.06. The box is Chrome's default checkbox (13 x 13,
 * margin 3 3 3 4) with `accent-color: var(--accent)` from base.css; the text beside it is its own Text and toggles too.
 */
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={{ marginTop: 3, marginRight: 3, marginBottom: 3, marginLeft: 4 }}
      >
        <View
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
          {checked ? <Text style={{ color: '#ffffff', fontSize: 10, lineHeight: 12, fontWeight: '700' }} accessible={false} importantForAccessibility="no">✓</Text> : null}
        </View>
      </Pressable>
      <Text onPress={() => onChange(!checked)} style={[font(13.6, 500), { color: t.text }]}>
        {label}
      </Text>
    </View>
  );
}

/** A <select>: form.05, a read-only field that shows the chosen option; tapping it cycles through the options. */
export function Select<V extends string | number>({ value, options, onChange, width, label = '' }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; width?: number; label?: string }) {
  const t = useT();
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <Pressable
      accessibilityRole="combobox"
      accessibilityLabel={label}
      onPress={() => onChange(options[(i + 1) % options.length].value)}
      style={{
        width,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: t.surface2,
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: t.radius * 0.7,
        paddingVertical: 10,
        paddingHorizontal: 12,
      }}
    >
      <Text numberOfLines={1} style={[font(15), { color: t.text, flex: 1 }]}>
        {options[i]?.label}
      </Text>
      <Text accessible={false} style={[font(10), { color: t.text }]}>
        ▼
      </Text>
    </Pressable>
  );
}

/* ---------- ui.jsx ---------- */

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children?: ReactNode }) {
  const t = useT();
  const [h, setH] = useState(0);
  if (!open) return null;
  return (
    <Portal>
      <View
        onLayout={(e) => setH(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, elevation: 30, padding: 16, justifyContent: 'center', alignItems: 'center' }}
      >
        {/* .modal-backdrop: rgba(8, 10, 20, .55); its backdrop-filter: blur(4px) has no tested mapping (SKILL.md), not drawn */}
        <Pressable accessible={false} onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8, 10, 20, 0.55)' }} />
        <View
          style={{
            backgroundColor: t.surface,
            borderWidth: 1,
            borderColor: t.border,
            borderRadius: t.radius * 1.3,
            width: '100%',
            maxWidth: 520,
            maxHeight: h ? h * 0.9 : undefined,
            overflow: 'hidden',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <H3 style={{ marginBottom: 0, flexShrink: 1 }}>{title}</H3>
            <IconButton label="Close" onPress={onClose}>
              <X size={18} color={t.text} />
            </IconButton>
          </View>
          {/* form.11: the body scrolls inside the dialog's maximum height */}
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {children}
          </ScrollView>
        </View>
      </View>
    </Portal>
  );
}

/** Animates the number inside a value ("₹12,400", 87) from 0 over 900 ms with an ease-out cubic, as the original. */
export function CountUp({ value, duration = 900, reduce }: { value: string | number; duration?: number; reduce?: boolean }) {
  const str = String(value);
  const m = str.match(/-?[\d,]+(\.\d+)?/);
  const [shown, setShown] = useState(m ? str.replace(m[0], '0') : str);
  const raf = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!m || reduce) {
      setShown(str);
      return;
    }
    const target = parseFloat(m[0].replace(/,/g, ''));
    const decimals = m[1] ? m[1].length - 1 : 0;
    const t0 = performance.now();
    const tick = (tm: number) => {
      const p = Math.min(1, (tm - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = (target * e).toFixed(decimals);
      const fmt = m[0].includes(',') ? inNum(Number(v), decimals) : v;
      setShown(str.replace(m[0], fmt));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [str]);
  return <>{shown}</>;
}

/** .card.stat: a row, gap 14, centred; .stat-icon 46 x 46, radius 14, in its tone. */
export function Stat({ icon: Icon, label, value, sub, tone = 'accent', reduce }: { icon: React.ComponentType<{ size?: number; color?: string }>; label: string; value: string | number; sub?: string; tone?: Tone; reduce?: boolean }) {
  const t = useT();
  const c = {
    accent: [t.accentSoft, t.accent],
    good: [mix(t.good, 15, 'transparent'), t.good],
    warn: [mix(t.warn, 18, 'transparent'), t.warn],
    bad: [mix(t.bad, 14, 'transparent'), t.bad],
    info: [mix(t.info, 14, 'transparent'), t.info],
  }[tone];
  return (
    <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c[0] }}>
        <Icon size={20} color={c[1]} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={[font(13.12, 600), { color: t.muted }]}>{label}</Text>
        <Text style={[font(24, 800, 1.5, -0.02), { color: t.text }]}>
          <CountUp value={value} reduce={reduce} />
        </Text>
        {sub ? <Text style={[font(12.48), { color: t.muted }]}>{sub}</Text> : null}
      </View>
    </Card>
  );
}

/** .empty: centred, padding 50 20; .empty-icon 54 px; h3; p.muted. */
export function Empty({ icon = '✨', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  const t = useT();
  return (
    <View style={{ alignItems: 'stretch', paddingVertical: 50, paddingHorizontal: 20 }}>
      <Text style={[font(54), { color: t.text, textAlign: 'center' }]}>{icon}</Text>
      <H3 style={{ textAlign: 'center' }}>{title}</H3>
      {text ? <Muted style={{ textAlign: 'center' }}>{text}</Muted> : null}
      {action}
    </View>
  );
}

/** .progress: 8 high, --surface2, pill, 1 px --border; the bar a gradient --accent to --accent-2, or one colour. */
export function Progress({ value, max = 100, color, track, border = true }: { value: number; max?: number; color?: string; track?: string; border?: boolean }) {
  const t = useT();
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <View style={{ height: 8, backgroundColor: track ?? t.surface2, borderRadius: 999, overflow: 'hidden', borderWidth: border ? 1 : 0, borderColor: t.border }}>
      {color ? (
        <View style={{ height: '100%', width: `${pct}%`, backgroundColor: color, borderRadius: 999 }} />
      ) : (
        <Gradient angle={90} colors={[t.accent, t.accent2]} style={{ height: '100%', width: `${pct}%`, borderRadius: 999 }} />
      )}
    </View>
  );
}

/** .ring: an svg ring (track --surface2, arc --accent, round caps) with the label centred over it. */
export function Ring({ value, max = 100, size = 120, stroke = 10, label, sub, color }: { value: number; max?: number; size?: number; stroke?: number; label: string; sub?: string; color?: string }) {
  const t = useT();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} stroke={t.surface2} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          stroke={color ?? t.accent}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>
        <Text style={[font(21.6, 700), { color: t.text }]}>{label}</Text>
        {sub ? <Text style={[font(12), { color: t.muted }]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

/** .page: a column, gap --gap. */
export function Page({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  return <View style={[{ gap: t.gap, width: '100%', maxWidth: 1320, alignSelf: 'center' }, style]}>{children}</View>;
}

/** .page-head: a wrapping row, space-between, align-items flex-end, gap 16. */
export function PageHead({ children }: { children?: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>{children}</View>;
}

/** .row: a wrapping row, centred, gap 10; .between: space-between. */
export function Row({ children, between, style }: { children?: ReactNode; between?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: between ? 'space-between' : 'flex-start' }, style]}>{children}</View>;
}

/**
 * display: grid with grid-template-columns: repeat(auto-fill | auto-fit, minmax(<min>px, 1fr)) and a gap: the number of
 * columns is floor((width + gap) / (min + gap)) of the measured width (CSS Grid, "repeat-to-fill"); auto-fit drops the
 * empty tracks, so fewer items than columns share the row. Items are laid out row by row, each 1fr.
 */
export function Grid({ min, gap, fit, children, style }: { min: number; gap: number; fit?: boolean; children: ReactNode[]; style?: StyleProp<ViewStyle> }) {
  const [w, setW] = useState(0);
  const items = children.filter((c) => c != null && c !== false);
  let cols = w ? Math.max(1, Math.floor((w + gap) / (min + gap))) : 1;
  if (fit) cols = Math.min(cols, Math.max(1, items.length));
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ gap }, style]}>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap }}>
          {Array.from({ length: cols }, (_, k) => (
            <View key={k} style={{ flex: 1, minWidth: 0 }}>
              {r[k] ?? null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export { BUTTON_FONT };
