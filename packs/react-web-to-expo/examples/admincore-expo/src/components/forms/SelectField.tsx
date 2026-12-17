// Port of src/components/forms/SelectField.tsx: a custom listbox (a button with role="combobox", not a native <select>), and of
// src/components/data/ColumnMenu.tsx. The trigger is drawn in the page (form.05: the closed control shows its value and carries the
// web's accessible name). The open panel floats above the page; it is a transparent Modal here because no compared state shows it
// open (routing.md: a Modal is its own window), and keyboard navigation (arrows, Home, End, type-ahead) has no counterpart on a phone.
import { useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { Dimensions, Modal, Pressable, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useColors } from '../../app/branding';
import { W, font } from '../../theme';
import { Icon } from '../Icon';
import { Checkbox } from '../ui';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface Anchor {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * `.gad-option-panel`: absolute, 5 below (or above with `.gad-select-above`) the trigger, at least its width, at most
 * min(260px, 100vw - 40px) wide and 220 high, surface, 1px border, radius 9, padding 4, shadow 0 9px 24px #0003.
 */
function Panel({
  anchor,
  above,
  onClose,
  children,
  minWidth,
}: {
  anchor: Anchor;
  above: boolean;
  onClose: () => void;
  children: ReactNode;
  minWidth?: number;
}) {
  const c = useColors();
  const screen = Dimensions.get('window');
  const width = Math.max(anchor.w, minWidth ?? 0);
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="" importantForAccessibility="no">
        <View
          style={{
            position: 'absolute',
            left: Math.min(anchor.x, screen.width - width - 8),
            ...(above ? { bottom: screen.height - anchor.y + 5 } : { top: anchor.y + anchor.h + 5 }),
            minWidth: width,
            maxWidth: Math.max(width, Math.min(260, screen.width - 40)),
            maxHeight: 220,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 9,
            padding: 4,
            elevation: 6,
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 9 },
          }}
        >
          {children}
        </View>
      </Pressable>
    </Modal>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  above = false,
  compact = false,
  weight = W[400],
  style,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  above?: boolean;
  /** `.gad-pagination-controls .gad-select-trigger { min-height: 34px; font-size: 12px }` */
  compact?: boolean;
  /** the trigger's `font: inherit` takes the weight of a `.gad-field` (600) inside the user form */
  weight?: (typeof W)[keyof typeof W];
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const selected = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const off = disabled || options.length === 0;
  const size = compact ? 12 : 13;
  return (
    <View style={style}>
      {/* `.gad-select-trigger`: row, centred, space-between, gap 9, min-height 40, 1px border, radius 8, padding 8px 11px,
          surface, 13px, width 100%; disabled at opacity 0.5. The chevron is the trigger's font size (1em), aria-hidden. */}
      <Pressable
        ref={ref}
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityState={{ expanded: anchor !== null, disabled: off }}
        disabled={off}
        onPress={() =>
          ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => setAnchor(anchor ? null : { x, y, w, h }))
        }
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 9,
          minHeight: compact ? 34 : 40,
          borderWidth: 1,
          borderColor: anchor ? c.accent : c.border,
          borderRadius: 8,
          paddingVertical: 8,
          paddingHorizontal: 11,
          backgroundColor: c.surface,
          opacity: off ? 0.5 : 1,
        }}
      >
        <Text numberOfLines={1} style={{ ...font(size), fontWeight: weight, color: c.text, flexShrink: 1 }}>
          {options[selected]?.label ?? ''}
        </Text>
        <Icon name="chevronDown" size={size} color={c.text} hidden />
      </Pressable>
      {anchor && (
        <Panel anchor={anchor} above={above} onClose={() => setAnchor(null)}>
          <View accessibilityRole="list" accessibilityLabel={label}>
            {options.map((option) => {
              const chosen = option.value === value;
              return (
                // `.gad-option`: row, centred, space-between, gap 10, min-height 36, padding 7px 9px, radius 5, 13px;
                // the selected one in accent-text at 650 with a check.
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: chosen }}
                  onPress={() => {
                    onChange(option.value);
                    setAnchor(null);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    minHeight: 36,
                    paddingVertical: 7,
                    paddingHorizontal: 9,
                    borderRadius: 5,
                    backgroundColor: chosen ? c.surfaceAlt : 'transparent',
                  }}
                >
                  <Text style={{ ...font(13), color: chosen ? c.accentText : c.text, fontWeight: chosen ? W[650] : W[400] }}>
                    {option.label}
                  </Text>
                  {chosen && <Icon name="check" size={13} color={c.accentText} hidden />}
                </Pressable>
              );
            })}
          </View>
        </Panel>
      )}
    </View>
  );
}

/** ColumnMenu.tsx: a trigger (FiColumns, the label, a chevron) and a panel of checkboxes, the required ones disabled. */
export function ColumnMenu({
  label,
  columns,
  hidden,
  onToggle,
  style,
}: {
  label: string;
  columns: readonly { id: string; label: string; required?: boolean }[];
  hidden: ReadonlySet<string>;
  onToggle: (id: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  return (
    <View style={style}>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={() => ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => setAnchor(anchor ? null : { x, y, w, h }))}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 9,
          minHeight: 40,
          borderWidth: 1,
          borderColor: anchor ? c.accent : c.border,
          borderRadius: 8,
          paddingVertical: 8,
          paddingHorizontal: 11,
          backgroundColor: c.surface,
        }}
      >
        <Icon name="columns" size={13} color={c.text} hidden />
        <Text numberOfLines={1} style={{ ...font(13), color: c.text, flexShrink: 1 }}>
          {label}
        </Text>
        <Icon name="chevronDown" size={13} color={c.text} hidden />
      </Pressable>
      {anchor && (
        // `.gad-column-panel`: min-width 155, max-content wide (phone: starts at the trigger's start edge)
        <Panel anchor={anchor} above={false} onClose={() => setAnchor(null)} minWidth={155}>
          <View accessibilityLabel={label}>
            {columns.map((col) => (
              // `.gad-column-option`: row, start, gap 10, min-height 36, padding 7px 9px, 13px; disabled at opacity 0.6
              <View
                key={col.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 36,
                  paddingVertical: 7,
                  paddingHorizontal: 9,
                  opacity: col.required ? 0.6 : 1,
                }}
              >
                <Checkbox
                  label={col.label}
                  checked={!hidden.has(col.id)}
                  disabled={col.required}
                  onChange={() => onToggle(col.id)}
                />
                <Text style={{ ...font(13), color: c.text }}>{col.label}</Text>
              </View>
            ))}
          </View>
        </Panel>
      )}
    </View>
  );
}
