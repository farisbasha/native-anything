// Shared pieces of the Taskify port: the original's components/ui (Button, Badge, ProgressBar, EmptyState, Input, Modal)
// with the Tailwind numbers read from the web trees (tw.02 to tw.05).
import type { LucideIcon } from 'lucide-react-native';
import { X } from 'lucide-react-native';
import { type ReactNode, useId, useLayoutEffect, useState } from 'react';
import {
  type AccessibilityState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { create } from 'zustand';
import { type Palette, tw, type, usePalette } from './theme';
import type { Priority, TaskStatus } from './types';

/** Inter, the original's font (index.html loads it from Google Fonts); bundled through the expo-font plugin. */
export const FONT = 'Inter';

type TStyle = TextStyle | false | null | undefined | (TextStyle | false | null | undefined)[];

/** A Text in the original's font, Tailwind's body size (16 / 24) unless the style says otherwise. */
export function T({
  style,
  children,
  ...rest
}: Omit<TextProps, 'style'> & { style?: TStyle; children?: ReactNode }) {
  return (
    <Text
      style={[{ fontFamily: FONT, fontSize: 16, lineHeight: 24, fontWeight: '400' }, style as TextStyle]}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** A lucide icon: hidden from assistive technology like the web's `aria-hidden` svg, drawn with react-native-svg. */
export function Icon({ icon: Glyph, size, color }: { icon: LucideIcon; size: number; color: string }) {
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Glyph size={size} color={color} strokeWidth={2} />
    </View>
  );
}

/* ---------------------------------------------------------------- Button */

export type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
export type Size = 'sm' | 'md' | 'lg' | 'icon';

const sizes: Record<Size, { box: ViewStyle; text: TextStyle }> = {
  sm: { box: { height: 32, paddingHorizontal: 12, columnGap: 6 }, text: type.xs }, // h-8 px-3 text-xs gap-1.5
  md: { box: { height: 36, paddingHorizontal: 16, columnGap: 8 }, text: type.sm }, // h-9 px-4 text-sm gap-2
  lg: { box: { height: 44, paddingHorizontal: 24, columnGap: 8 }, text: type.base }, // h-11 px-6 text-base gap-2
  icon: { box: { height: 36, width: 36 }, text: type.sm }, // h-9 w-9
};

function variantColours(v: Variant, p: Palette): { bg?: string; fg: string; border?: string } {
  switch (v) {
    case 'primary':
      return { bg: tw.indigo600, fg: tw.white };
    case 'secondary':
      return { bg: p.chip, fg: p.body };
    case 'ghost':
      return { fg: p.ghost };
    case 'danger':
      return { bg: tw.red600, fg: tw.white };
    case 'outline':
      return { fg: p.body, border: p.border };
  }
}

export function useButtonFg(variant: Variant) {
  return variantColours(variant, usePalette()).fg;
}

/**
 * `<button>` with the original's variant and size classes. `label` is the web's accessible name (a11y.02);
 * `children` draw the content (an icon and a text).
 */
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  onPress,
  style,
  children,
  state,
  accessible,
}: {
  label: string;
  variant?: Variant;
  size?: Size;
  onPress?: () => void;
  style?: ViewStyle | ViewStyle[];
  children?: ReactNode;
  state?: AccessibilityState;
  accessible?: boolean;
}) {
  const p = usePalette();
  const c = variantColours(variant, p);
  const s = sizes[size];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={state}
      accessible={accessible}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
          backgroundColor: c.bg,
          ...(c.border ? { borderWidth: 1, borderColor: c.border } : null),
        },
        s.box,
        style as ViewStyle,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** The text of a button, in the button's size and colour, weight 500 (`font-medium`). */
export function ButtonText({
  variant = 'primary',
  size = 'md',
  children,
  style,
}: {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
  style?: TextStyle;
}) {
  const fg = useButtonFg(variant);
  return <T style={[sizes[size].text, { fontWeight: '500', color: fg }, style]}>{children}</T>;
}

/* ---------------------------------------------------------------- Badges */

const priorityConfig: Record<Priority, { label: string; bg: string; fg: string }> = {
  critical: { label: 'Critical', bg: tw.red100, fg: tw.red700 },
  high: { label: 'High', bg: tw.orange100, fg: tw.orange700 },
  medium: { label: 'Medium', bg: tw.yellow100, fg: tw.yellow700 },
  low: { label: 'Low', bg: tw.slate100, fg: tw.slate600 },
};

const statusConfig: Record<TaskStatus, { label: string; bg: string; fg: string }> = {
  todo: { label: 'To Do', bg: tw.slate100, fg: tw.slate600 },
  in_progress: { label: 'In Progress', bg: tw.blue100, fg: tw.blue700 },
  in_review: { label: 'In Review', bg: tw.purple100, fg: tw.purple700 },
  done: { label: 'Done', bg: tw.green100, fg: tw.green700 },
};

/** inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium: 20 dp high. */
export function Pill({
  label,
  bg,
  fg,
  px = 10,
  small,
}: {
  label: ReactNode;
  bg: string;
  fg: string;
  px?: number;
  small?: boolean;
}) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 9999, paddingHorizontal: px, paddingVertical: 2 }}>
      <T style={[small ? type.xs10 : type.xs, { fontWeight: '500', color: fg }]}>{label}</T>
    </View>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const c = priorityConfig[priority];
  return <Pill label={c.label} bg={c.bg} fg={c.fg} />;
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const c = statusConfig[status];
  return <Pill label={c.label} bg={c.bg} fg={c.fg} />;
}

/** rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600: "#" and the tag are two text nodes. */
export function TagBadge({ tag }: { tag: string }) {
  const p = usePalette();
  return (
    <View style={{ backgroundColor: p.tagBg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
      <T style={[type.xs, { fontWeight: '500', color: p.tagFg }]}>#{tag}</T>
    </View>
  );
}

/* ---------------------------------------------------------------- ProgressBar */

export function ProgressBar({
  value,
  showLabel = false,
  size = 'sm',
  color,
  style,
}: {
  value: number;
  showLabel?: boolean;
  size?: 'sm' | 'md';
  color?: string;
  style?: ViewStyle;
}) {
  const p = usePalette();
  const clampedValue = Math.min(100, Math.max(0, value));
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }, style]}>
      <View
        style={{
          flex: 1,
          height: size === 'sm' ? 6 : 10,
          borderRadius: 9999,
          overflow: 'hidden',
          backgroundColor: p.chip,
        }}
      >
        <View
          style={{
            height: '100%',
            width: `${clampedValue}%`,
            borderRadius: 9999,
            backgroundColor: color || '#6366f1',
          }}
        />
      </View>
      {showLabel && (
        <T style={[type.xs, { width: 32, textAlign: 'right', fontWeight: '500', color: p.muted }]}>
          {clampedValue}%
        </T>
      )}
    </View>
  );
}

/* ---------------------------------------------------------------- EmptyState */

export function EmptyState({
  icon,
  iconSize,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  iconSize: number;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 64 }}>
      <View
        style={{
          marginBottom: 16,
          width: 64,
          height: 64,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 16,
          backgroundColor: p.chip,
        }}
      >
        <Icon icon={icon} size={iconSize} color={p.faint} />
      </View>
      <T
        accessibilityRole="header"
        style={[type.base, { marginBottom: 4, fontWeight: '600', color: p.strong, textAlign: 'center' }]}
      >
        {title}
      </T>
      <T style={[type.sm, { marginBottom: 24, maxWidth: 384, color: p.muted, textAlign: 'center' }]}>
        {description}
      </T>
      {action}
    </View>
  );
}

/* ---------------------------------------------------------------- Form fields */

function FieldLabel({ children }: { children: string }) {
  const p = usePalette();
  return <T style={[type.sm, { fontWeight: '500', color: p.body }]}>{children}</T>;
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <T style={[type.xs, { color: tw.red600 }]}>{children}</T>;
}

function useFieldBox(error?: string): TextStyle {
  const p = usePalette();
  return {
    borderWidth: 1,
    borderColor: error ? tw.red400 : p.border,
    borderRadius: 8,
    backgroundColor: p.input,
    paddingHorizontal: 12,
    fontFamily: FONT,
    fontSize: 14,
    fontWeight: '400',
    color: p.inputText,
  };
}

/** Input: `div.space-y-1.5` > label, the field (38 dp: py-2 + 20 + borders), the error. Named by the label, else the placeholder (form.01, form.03). */
export function Input({
  label,
  error,
  leftIcon,
  placeholder,
  value,
  onChangeText,
  ...rest
}: {
  label?: string;
  error?: string;
  leftIcon?: LucideIcon;
  placeholder?: string;
  value: string;
  onChangeText: (v: string) => void;
} & Omit<TextInputProps, 'style'>) {
  const box = useFieldBox(error);
  return (
    <View style={{ rowGap: 6 }}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <View>
        {leftIcon ? (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 12, top: 0, bottom: 0, justifyContent: 'center', zIndex: 1 }}
          >
            <Icon icon={leftIcon} size={16} color={tw.slate400} />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={label ?? placeholder}
          placeholder={placeholder}
          placeholderTextColor={tw.slate400}
          value={value}
          onChangeText={onChangeText}
          style={[
            box,
            { height: 38, paddingVertical: 0, textAlignVertical: 'center' },
            leftIcon ? { paddingLeft: 36 } : null,
          ]}
          {...rest}
        />
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

export function Textarea({
  label,
  placeholder,
  value,
  onChangeText,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
}) {
  const box = useFieldBox();
  return (
    <View style={{ rowGap: 6 }}>
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={tw.slate400}
        multiline
        value={value}
        onChangeText={onChangeText}
        style={[box, { height: 80, paddingVertical: 8, lineHeight: 20, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

export interface Option {
  value: string;
  label: string;
}

/**
 * `<select>` (form.05): a TextInput showing the current option, named by the label or aria-label, 37 dp high like Chrome's.
 * A transparent Pressable over it (not a control: `accessible={false}`) opens the option list; the native list is not measured.
 */
export function Select({
  label,
  ariaLabel,
  error,
  value,
  options,
  onChange,
  style,
}: {
  label?: string;
  ariaLabel?: string;
  error?: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  style?: ViewStyle;
}) {
  const p = usePalette();
  const box = useFieldBox(error);
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <View style={[{ rowGap: 6 }, style]}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <View>
        <TextInput
          accessibilityLabel={label ?? ariaLabel}
          value={current}
          showSoftInputOnFocus={false}
          caretHidden
          contextMenuHidden
          style={[box, { height: 37, paddingVertical: 0, paddingRight: 32, textAlignVertical: 'center' }]}
        />
        {/* Chrome's drop-down arrow: drawn, but not an item of the web tree, so views and no icon */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 12,
            top: 13,
            width: 8,
            height: 8,
            borderRightWidth: 1.5,
            borderBottomWidth: 1.5,
            borderColor: p.inputText,
            transform: [{ rotate: '45deg' }],
          }}
        />
        <Pressable accessible={false} onPress={() => setOpen((o) => !o)} style={StyleSheet.absoluteFill} />
        {open && (
          <View
            style={{
              position: 'absolute',
              top: 39,
              left: 0,
              right: 0,
              zIndex: 20,
              borderWidth: 1,
              borderColor: p.border,
              borderRadius: 8,
              backgroundColor: p.surface,
              paddingVertical: 4,
            }}
          >
            {options.map((o) => (
              <Pressable
                key={o.value}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                onPress={() => {
                  setOpen(false);
                  onChange(o.value);
                }}
                style={{ paddingHorizontal: 12, paddingVertical: 6 }}
              >
                <T style={[type.sm, { color: p.inputText }]}>{o.label}</T>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

/** `<input type="date">`: a text field for yyyy-mm-dd (form.05); Chrome's "mm/dd/yyyy" hint and calendar button are not in the web tree. */
export function DateInput({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
}) {
  const box = useFieldBox();
  return (
    <View style={{ rowGap: 6 }}>
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType="numbers-and-punctuation"
        style={[box, { height: 38, paddingVertical: 0, textAlignVertical: 'center' }]}
      />
    </View>
  );
}

/* ---------------------------------------------------------------- Portal */

// The original's dialogs are `position: fixed`: they cover the whole viewport even when a card renders them (TaskCard's
// confirm dialog). React Native has no fixed position, so dialogs render into one host at the root of the screen.
const usePortals = create<{ nodes: Record<string, ReactNode> }>(() => ({ nodes: {} }));

export function Portal({ children }: { children: ReactNode }) {
  const id = useId();
  useLayoutEffect(() => {
    usePortals.setState((s) => ({ nodes: { ...s.nodes, [id]: children } }));
  }, [id, children]);
  useLayoutEffect(
    () => () =>
      usePortals.setState((s) => {
        const { [id]: _gone, ...rest } = s.nodes;
        return { nodes: rest };
      }),
    [id],
  );
  return null;
}

export function PortalHost() {
  const nodes = usePortals((s) => s.nodes);
  return (
    <>
      {Object.entries(nodes).map(([id, node]) => (
        <View key={id} pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
          {node}
        </View>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- Modal */

const modalWidths = { sm: 448, md: 576, lg: 672 }; // max-w-md, max-w-xl, max-w-2xl: wider than the phone

/**
 * The original's Modal: a fixed overlay with a black/40 backdrop (blur not ported) and a centred panel.
 * Drawn as an absolute overlay in the same screen, not a React Native Modal (routing.md, "Modal hides the page").
 */
export function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  footer,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  footer?: ReactNode;
}) {
  if (!isOpen) return null;
  return (
    <Portal>
      <ModalPanel onClose={onClose} title={title} size={size} footer={footer}>
        {children}
      </ModalPanel>
    </Portal>
  );
}

function ModalPanel({
  onClose,
  title,
  children,
  size,
  footer,
}: {
  onClose: () => void;
  title: string;
  children: ReactNode;
  size: 'sm' | 'md' | 'lg';
  footer?: ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 16 }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.4)' }]} />
      <View
        style={{
          width: '100%',
          maxWidth: modalWidths[size],
          maxHeight: '90%',
          borderRadius: 16,
          backgroundColor: p.surface,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: p.divider,
            paddingHorizontal: 24,
            paddingVertical: 16,
          }}
        >
          <T accessibilityRole="header" style={[type.base, { fontWeight: '600', color: p.heading }]}>
            {title}
          </T>
          <Button label="Close modal" variant="ghost" size="icon" onPress={onClose}>
            <Icon icon={X} size={16} color={p.ghost} />
          </Button>
        </View>
        <ScrollView
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 20 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              columnGap: 12,
              borderTopWidth: 1,
              borderTopColor: p.divider,
              paddingHorizontal: 24,
              paddingVertical: 16,
            }}
          >
            {footer}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  isDestructive = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  isDestructive?: boolean;
}) {
  const p = usePalette();
  const v: Variant = isDestructive ? 'danger' : 'primary';
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button label="Cancel" variant="outline" onPress={onClose}>
            <ButtonText variant="outline">Cancel</ButtonText>
          </Button>
          <Button
            label={confirmLabel}
            variant={v}
            onPress={() => {
              onConfirm();
              onClose();
            }}
          >
            <ButtonText variant={v}>{confirmLabel}</ButtonText>
          </Button>
        </>
      }
    >
      <T style={[type.sm, { color: p.ghost }]}>{message}</T>
    </Modal>
  );
}
