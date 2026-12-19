// The original's shared classes (base.css) and components (components/ui.jsx) as React Native components. Every number comes from
// base.css at the phone width (the `max-width: 860px` and `600px` blocks apply), 1 CSS px = 1 dp; rule ids in MAPPING.md.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Star, X } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import type { IconType } from '../lib/config';
import { font, size, S, T, FAMILY } from './text';
import { useTheme } from './theme';
import { Portal } from './portal';
import { useArea } from './area';
import { alpha, angle, BAD, GOOD, INFO, WARN, mix } from './tokens';

/** Chrome draws a placeholder in #757575 when the page sets no `::placeholder` colour (form.07). */
export const PLACEHOLDER = '#757575';
const G135 = angle(135);

/** A flat linear gradient (`linear-gradient(<deg>deg, a, b)`): the view itself, so what it holds sits on it. */
export function Grad({ deg, colors, style, children }: { deg: number; colors: [string, string]; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const a = angle(deg);
  return (
    <LinearGradient colors={colors} start={a.start} end={a.end} style={style}>
      {children}
    </LinearGradient>
  );
}

/** .card */
export function Card({ style, children, pad }: { style?: StyleProp<ViewStyle>; children?: ReactNode; pad?: number }) {
  const t = useTheme();
  return (
    <View
      style={[
        { backgroundColor: t.c.surface, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius, padding: pad ?? t.pad, elevation: 1 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type BtnKind = 'plain' | 'primary' | 'soft' | 'ghost' | 'danger' | 'good' | 'white';

/** .btn and its variants (.primary, .soft, .ghost, .danger, .good, .sm, .block). A link styled as a button keeps the link role. */
export function Btn({
  label,
  kind = 'plain',
  sm,
  block,
  icon: Icon,
  iconAfter: After,
  onPress,
  link,
  disabled,
  style,
  name,
  row,
}: {
  row?: boolean;
  label: string;
  kind?: BtnKind;
  sm?: boolean;
  block?: boolean;
  icon?: IconType;
  iconAfter?: IconType;
  onPress?: () => void;
  link?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  name?: string;
}) {
  const t = useTheme();
  const fg =
    kind === 'primary' ? '#ffffff' : kind === 'soft' ? t.accent : kind === 'danger' ? BAD : kind === 'good' ? GOOD : kind === 'white' ? '#111111' : t.c.text;
  const bg =
    kind === 'soft'
      ? t.accentSoft
      : kind === 'danger'
        ? alpha(BAD, 0.14)
        : kind === 'good'
          ? alpha(GOOD, 0.16)
          : kind === 'ghost'
            ? 'transparent'
            : kind === 'white'
              ? '#ffffff'
              : t.c.surface2;
  const fs = sm ? 13.6 : 15;
  const box: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: kind === 'ghost' ? t.c.border : 'transparent',
    borderRadius: t.radius * 0.7,
    paddingVertical: sm ? 6 : 10,
    paddingHorizontal: sm ? 10 : 16,
    opacity: disabled ? 0.6 : 1,
  };
  const iconSize = sm ? 14 : 16;
  const inner = (
    <>
      {Icon ? <Icon size={iconSize} color={fg} /> : null}
      <T style={[size(fs), font('600'), { color: fg }]}>{label}</T>
      {After ? <After size={iconSize} color={fg} /> : null}
    </>
  );
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={name ?? label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={[block ? { alignSelf: 'stretch' } : row ? null : { alignSelf: 'flex-start' }, style]}
    >
      {kind === 'primary' ? (
        <LinearGradient colors={[t.accent, t.accent2]} start={G135.start} end={G135.end} style={box}>
          {inner}
        </LinearGradient>
      ) : (
        <View style={[box, { backgroundColor: bg }]}>{inner}</View>
      )}
    </Pressable>
  );
}

/** .icon-btn: 36 x 36, radius 10, no text; the web's aria-label is its name. */
export function IconBtn({ icon: Icon, name, onPress, size: s = 18, color, style }: { icon: IconType; name: string; onPress?: () => void; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={[{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Icon size={s} color={color ?? t.c.text} />
    </Pressable>
  );
}

export type Tone = 'accent' | 'good' | 'warn' | 'bad' | 'info';

/** .badge (inline-flex, so as wide as its text; `text-transform: capitalize`, text.07). */
export function Badge({ text, tone = 'accent', icon: Icon, style, textStyle }: { text: string; tone?: Tone; icon?: IconType; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle> }) {
  const t = useTheme();
  const map: Record<Tone, [string, string]> = {
    accent: [t.accentSoft, t.accent],
    good: [alpha(GOOD, 0.15), GOOD],
    warn: [alpha(WARN, 0.18), mix(WARN, 0.8, t.c.text)],
    bad: [alpha(BAD, 0.14), BAD],
    info: [alpha(INFO, 0.14), INFO],
  };
  const [bg, fg] = map[tone];
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: bg },
        style,
      ]}
    >
      {Icon ? <Icon size={13} color={(StyleSheet.flatten(textStyle)?.color as string) ?? fg} /> : null}
      <T style={[size(12), font('700'), { color: fg, textTransform: 'capitalize' }, textStyle]}>{text}</T>
    </View>
  );
}

/** .chip (and .chip.active) */
export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        borderWidth: 1,
        borderColor: active ? t.accent : t.c.border,
        backgroundColor: active ? t.accent : t.c.surface,
        paddingVertical: 7,
        paddingHorizontal: 14,
        borderRadius: 999,
      }}
    >
      <T numberOfLines={1} style={[size(14.08), font('600'), { color: active ? '#ffffff' : t.c.text }]}>
        {label}
      </T>
    </Pressable>
  );
}

/** A field label (`label { font-size: .85rem; font-weight: 600; color: var(--muted) }`); in `.form` it has 6 dp above it. */
export function Label({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <T style={[size(13.6), font('600'), { color: t.c.muted, alignSelf: 'flex-start' }, style]}>{text}</T>;
}

type FieldProps = Omit<TextInputProps, 'style'> & { style?: StyleProp<TextStyle>; rows?: number; name?: string };

/**
 * input, textarea: `width: 100%; padding: 10px 12px; border: 1px; border-radius: calc(var(--radius) * .7); background: var(--surface2)`,
 * font 15px / 1.5. The height is the box model: line height x rows + padding + border. The accessible name is the web's: a placeholder
 * when the field has one and no label (form.03), nothing else (`<label>` elements of this app are not tied to their fields).
 */
export function Field({ style, rows, name, placeholder, ...rest }: FieldProps) {
  const t = useTheme();
  const lines = rows ?? 1;
  const flat = StyleSheet.flatten(style) ?? {};
  const pv = (flat.paddingVertical as number | undefined) ?? 10;
  const bw = (flat.borderWidth as number | undefined) ?? 1;
  const lh = (flat.lineHeight as number | undefined) ?? 22.5;
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      placeholder={placeholder}
      placeholderTextColor={PLACEHOLDER}
      accessibilityLabel={name ?? placeholder}
      multiline={lines > 1}
      textAlignVertical={lines > 1 ? 'top' : 'center'}
      {...rest}
      style={[
        {
          alignSelf: 'stretch',
          backgroundColor: t.c.surface2,
          borderWidth: 1,
          borderColor: t.c.border,
          borderRadius: t.radius * 0.7,
          paddingVertical: 10,
          paddingHorizontal: 12,
          fontSize: 15,
          lineHeight: 22.5,
          color: t.c.text,
          fontFamily: FAMILY['400'],
          fontWeight: '400',
        },
        style,
        { height: lh * lines + pv * 2 + bw * 2 },
      ]}
    />
  );
}

/**
 * A <select> (form.13): a field that shows the chosen option as its value, opens the options on press, has the web's name only
 * when the web field has one. Chrome's own arrow is not part of the page tree and is not drawn.
 */
export function Select({ value, options, onChange, style, name }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; style?: StyleProp<TextStyle>; name?: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <>
      <Field
        value={current}
        name={name}
        showSoftInputOnFocus={false}
        caretHidden
        contextMenuHidden
        onPressIn={() => setOpen(true)}
        style={style}
      />
      {open ? (
        <Portal>
          <View style={StyleSheet.absoluteFill}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8, 10, 20, 0.55)' }]} onTouchEnd={() => setOpen(false)} />
            <View style={{ flex: 1, justifyContent: 'center', padding: 16 }} pointerEvents="box-none">
              <Card pad={8}>
                <ScrollView style={{ maxHeight: 420 }}>
                  {options.map((o) => (
                    <Pressable
                      key={o.value}
                      accessibilityRole="button"
                      accessibilityLabel={o.label}
                      onPress={() => {
                        onChange(o.value);
                        setOpen(false);
                      }}
                      style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: o.value === value ? t.accentSoft : 'transparent' }}
                    >
                      <T>{o.label}</T>
                    </Pressable>
                  ))}
                </ScrollView>
              </Card>
            </View>
          </View>
        </Portal>
      ) : null}
    </>
  );
}

/**
 * form.10: a select sized by its options is as wide as its widest option's text, rounded up, plus its padding and borders, plus 20 dp
 * for Chrome's arrow (Linux). The option texts are measured here in the field's own font, in views with opacity 0 (not drawn, not in
 * the tree).
 */
export function useWidest(labels: string[], style: StyleProp<TextStyle>): [number, ReactNode] {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const widest = Math.max(0, ...labels.map((l) => widths[l] ?? 0));
  const measurer = (
    <View style={{ position: 'absolute', opacity: 0, left: 0, top: 0, width: 1000 }} pointerEvents="none">
      {labels.map((l) => (
        <View key={l} style={{ flexDirection: 'row' }}>
          <T
            style={style}
            onTextLayout={(e) => {
              const w = Math.max(0, ...e.nativeEvent.lines.map((x) => x.width));
              setWidths((m) => (m[l] === w ? m : { ...m, [l]: w }));
            }}
          >
            {l}
          </T>
        </View>
      ))}
    </View>
  );
  return [Math.ceil(widest), measurer];
}

/**
 * A native checkbox (form.06): Chrome's 13 x 13 box with the user-agent margin 3 3 3 4, filled with `accent-color` (here the theme
 * accent, base.css `input[type='checkbox'] { accent-color: var(--accent) }`) and a white tick when checked, `#767676` border otherwise.
 */
export function Checkbox({ checked, onChange, name }: { checked: boolean; onChange: (v: boolean) => void; name: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{
        width: 13,
        height: 13,
        marginTop: 3,
        marginRight: 3,
        marginBottom: 3,
        marginLeft: 4,
        borderRadius: 2,
        borderWidth: checked ? 0 : 1,
        borderColor: '#767676',
        backgroundColor: checked ? t.accent : '#ffffff',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? (
        <View style={{ width: 4, height: 7, borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#ffffff', transform: [{ rotate: '45deg' }], marginTop: -2 }} />
      ) : null}
    </Pressable>
  );
}

/** `<label class="check"><input type="checkbox"/> text</label>`: flex row, gap 8, weight 500, the text colour. */
export function CheckRow({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
      <Checkbox checked={checked} onChange={onChange} name={text} />
      <View onTouchEnd={() => onChange(!checked)}>
        <T style={[size(13.6), font('500')]}>{text}</T>
      </View>
    </View>
  );
}

/** .switch: a checkbox drawn 42 x 24, radius 999, `var(--border)` off and the accent on, an 18 dp white knob 3 dp in. */
export function Switch({ checked, onChange, name }: { checked: boolean; onChange: (v: boolean) => void; name: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{ width: 42, height: 24, borderRadius: 999, backgroundColor: checked ? t.accent : t.c.border, flexShrink: 0 }}
    >
      <View style={{ position: 'absolute', top: 3, left: checked ? 21 : 3, width: 18, height: 18, borderRadius: 9, backgroundColor: '#ffffff', elevation: 2 }} />
    </Pressable>
  );
}

/**
 * <input type="range">: no React Native control and no pack rule. A track the width of the field with the accent fill, and a field
 * over it that carries the value as the web's range does (a textbox with the value as its text); a press sets the value from where it
 * lands. Dragging is not ported.
 */
export function Range({ value, min, max, step, onChange }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const pct = (value - min) / (max - min);
  return (
    // Chrome's range: 16 tall with the user-agent margin 2 on every side; base.css gives it width 100%, so it overhangs by the margin.
    <View style={{ width: '100%', height: 16, margin: 2, justifyContent: 'center' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {/* The value field is drawn first, under the track and thumb, in the card's surface colour: Android drew a 'transparent'
          text colour in black (first launch). */}
      <TextInput
        value={String(value)}
        showSoftInputOnFocus={false}
        caretHidden
        contextMenuHidden
        onPressIn={(e) => {
          if (!w) return;
          const raw = min + (Math.max(0, Math.min(w, e.nativeEvent.locationX)) / w) * (max - min);
          onChange(Math.round(raw / step) * step);
        }}
        style={[StyleSheet.absoluteFill, { color: t.c.surface, padding: 0, fontSize: 15 }]}
      />
      <View style={{ height: 4, borderRadius: 2, backgroundColor: '#efefef' }} pointerEvents="none">
        <View style={{ width: `${pct * 100}%`, height: 4, borderRadius: 2, backgroundColor: t.accent }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, pct * (w - 16)), width: 16, height: 16, borderRadius: 8, backgroundColor: t.accent }} />
    </View>
  );
}

/** .progress and .progress-bar (the default bar is the accent gradient, 90deg). */
export function Progress({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <View style={{ height: 8, backgroundColor: t.c.surface2, borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: t.c.border }}>
      {color ? (
        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: 999 }} />
      ) : (
        <Grad deg={90} colors={[t.accent, t.accent2]} style={{ width: `${pct}%`, height: '100%', borderRadius: 999 }} />
      )}
    </View>
  );
}

/** Ring (components/ui.jsx): an SVG circle with the value as a dash, the label and sub text centred over it. */
export function Ring({ value, max = 100, size: sz = 120, stroke = 10, label, sub }: { value: number; max?: number; size?: number; stroke?: number; label: string; sub?: string }) {
  const t = useTheme();
  const r = (sz - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <View style={{ width: sz, height: sz, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={sz} height={sz} style={StyleSheet.absoluteFill} color={t.c.surface2}>
        <Circle cx={sz / 2} cy={sz / 2} r={r} strokeWidth={stroke} stroke={t.c.surface2} fill="none" />
        <Circle
          cx={sz / 2}
          cy={sz / 2}
          r={r}
          strokeWidth={stroke}
          stroke={t.accent}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${sz / 2} ${sz / 2})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>
        <T style={[size(21.6), font('700'), { textAlign: 'center' }]}>{label}</T>
        {sub ? <T style={[size(12), { color: t.c.muted, textAlign: 'center' }]}>{sub}</T> : null}
      </View>
    </View>
  );
}

/** Stars (components/ui.jsx): five lucide stars, filled up to the value. */
export function Stars({ value = 0, onChange, size: s = 16 }: { value?: number; onChange?: (v: number) => void; size?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => {
        const on = value >= i - 0.25;
        const star = <Star key={i} size={s} color={on ? WARN : t.c.border} fill={on ? WARN : 'none'} />;
        return onChange ? (
          <View key={i} onTouchEnd={() => onChange(i)}>
            {star}
          </View>
        ) : (
          star
        );
      })}
    </View>
  );
}

/** Empty (components/ui.jsx): .empty, centred, padding 50 20; the icon at 54px. */
export function Empty({ icon = '✨', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 50, paddingHorizontal: 20 }}>
      <T style={[size(54), { textAlign: 'center' }]}>{icon}</T>
      <T style={[size(16.8, 1.2), font('700'), { letterSpacing: -0.168, marginBottom: 6, textAlign: 'center' }]}>{title}</T>
      {text ? <T style={{ color: t.c.muted, marginBottom: 8, textAlign: 'center' }}>{text}</T> : null}
      {action}
    </View>
  );
}

/** Tabs (components/ui.jsx): .tabs row with a bottom border, .tab with a 2 dp bottom border in the accent when active. */
export function Tabs({ tabs, value, onChange }: { tabs: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4, borderBottomWidth: 1, borderBottomColor: t.c.border }}>
      {tabs.map((tab) => {
        const on = value === tab.value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            onPress={() => onChange(tab.value)}
            style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: on ? t.accent : 'transparent' }}
          >
            <T numberOfLines={1} style={[font('600'), { color: on ? t.accent : t.c.muted }]}>
              {tab.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Modal (components/ui.jsx): a backdrop over the whole app area, `rgba(8, 10, 20, .55)` (its `backdrop-filter: blur(4px)` is not
 * drawn: no tested mapping in the pack), padding 16, the dialog centred; `max-height: 90vh` of the app area and a body that scrolls
 * (form.11). A press on the backdrop closes it, as the original's `onMouseDown` does.
 */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children?: ReactNode; wide?: boolean }) {
  const t = useTheme();
  const area = useArea();
  if (!open) return null;
  return (
    <Portal>
      <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8, 10, 20, 0.55)' }]} onTouchEnd={onClose} />
        <View style={{ flex: 1, padding: 16, alignItems: 'center', justifyContent: 'center' }} pointerEvents="box-none">
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: t.c.surface,
              borderWidth: 1,
              borderColor: t.c.border,
              borderRadius: t.radius * 1.3,
              width: '100%',
              maxWidth: wide ? 880 : 520,
              maxHeight: area.h ? area.h * 0.9 : '90%',
              overflow: 'hidden',
              elevation: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 16,
                paddingHorizontal: 20,
                borderBottomWidth: 1,
                borderBottomColor: t.c.border,
              }}
            >
              <T accessibilityRole="header" style={[size(16.8, 1.2), font('700'), { letterSpacing: -0.168 }]}>
                {title}
              </T>
              <IconBtn icon={X} name="Close" onPress={onClose} />
            </View>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </View>
        </View>
      </View>
    </Portal>
  );
}

/** Stat (components/ui.jsx): .card.stat, a 46 dp tone box with a 20 dp icon, label, value and sub text. The count-up animation is not ported. */
export function Stat({ icon: Icon, label, value, sub, tone = 'accent' }: { icon: IconType; label: string; value: string | number; sub?: string; tone?: Tone }) {
  const t = useTheme();
  const tones: Record<Tone, [string, string]> = {
    accent: [t.accentSoft, t.accent],
    good: [alpha(GOOD, 0.15), GOOD],
    warn: [alpha(WARN, 0.18), WARN],
    bad: [alpha(BAD, 0.14), BAD],
    info: [alpha(INFO, 0.14), INFO],
  };
  const [bg, fg] = tones[tone];
  return (
    <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, flexShrink: 0 }}>
        <Icon size={20} color={fg} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <T style={[size(13.12), font('600'), { color: t.c.muted }]}>{label}</T>
        <T style={[size(24), font('800'), { letterSpacing: -0.48 }]}>{String(value)}</T>
        {sub ? <T style={[size(12.48), { color: t.c.muted }]}>{sub}</T> : null}
      </View>
    </Card>
  );
}

/** h1 (1.4rem below 860px, line-height 1.2, letter-spacing -.01em, margin-bottom 6) */
export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <T accessibilityRole="header" style={[size(22.4, 1.2), font('700'), { letterSpacing: -0.224, marginBottom: 6 }, style]}>
      {children}
    </T>
  );
}

/** h3 (1.05rem, line-height 1.2, letter-spacing -.01em, margin-bottom 6) */
export function H3({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <T accessibilityRole="header" style={[size(16.8, 1.2), font('700'), { letterSpacing: -0.168, marginBottom: 6 }, style]}>
      {children}
    </T>
  );
}

/** p.muted with the paragraph margin (0 0 8px) */
export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <T style={[{ color: t.c.muted, marginBottom: 8 }, style]}>{children}</T>;
}

/** .page-head: a wrapping row, space-between, items at the end, gap 16. */
export function PageHead({ title, sub, children }: { title: ReactNode; sub: ReactNode; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
      <View style={{ flexShrink: 1 }}>
        <H1>{title}</H1>
        <Muted>{sub}</Muted>
      </View>
      {children}
    </View>
  );
}

export { S };
