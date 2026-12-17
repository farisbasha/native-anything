// Shared page pieces: `.toolbar`, the table card, the row action buttons, and their auto-table specs.
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../store';
import { R, font } from '../theme';
import { Btn, Input, type BtnVariant } from './ui';
import type { Spec } from './table';

/** `.toolbar`: flex, gap 10, wrap, centred; surface, border, padding 12 14, radius 14, shadow-sm. */
export function Toolbar({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        alignItems: 'center',
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.border,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: R.card,
        shadowColor: '#0b0b0d',
        shadowOpacity: 0.04,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      }}
    >
      {children}
    </View>
  );
}

/** `.toolbar .grow { flex: 1; min-width: 200px }` */
export const GROW: ViewStyle = { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 200 };

/** `.card.table-card`: the card with padding 0 and overflow hidden. */
export function TableCard({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: R.card,
        overflow: 'hidden',
        shadowColor: '#0b0b0d',
        shadowOpacity: 0.05,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      }}
    >
      {children}
    </View>
  );
}

export const BTN_SM_TEXT = font(12, 500, 'normal');
export const BTN_SM_LINK_TEXT = font(12, 500, 1.5);

/** A `.btn.btn-sm` in the auto table: its text on one line (`.btn { white-space: nowrap }`) plus padding 11 + 11 and borders. */
export const btnSmSpec = (label: string): Spec => ({ t: 'row', c: [{ t: 'text', s: label, st: BTN_SM_TEXT, nowrap: true }], gap: 0, pad: 24 });

export interface RowAction {
  label: string;
  onPress: () => void;
  variant?: BtnVariant;
  link?: boolean;
}

/** `.row-actions`: inline-flex, gap 5, centred, `justify-content: flex-end`, wrap. */
export function RowActions({ actions, style }: { actions: RowAction[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center', justifyContent: 'flex-end' }, style]}>
      {actions.map((a) => (
        <Btn key={a.label} label={a.label} size="sm" variant={a.variant ?? 'ghost'} link={a.link} onPress={a.onPress} />
      ))}
    </View>
  );
}

export const rowActionsSpec = (labels: string[]): Spec => ({ t: 'row', c: labels.map(btnSmSpec), gap: 5, wrap: true });

/**
 * `<input type="date">` in the toolbar (form.05): a field showing the value, typed as YYYY-MM-DD here because a native date
 * picker is not in the tree. `.toolbar input[type="date"] { width: auto; min-width: 140px }`: the intrinsic width of
 * Chrome's date field has no rule yet (form.08), so the port uses the 140 minimum and logs the gap.
 */
export function DateField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Input value={value} onChangeText={onChange} label={label} placeholder="yyyy-mm-dd" keyboardType="numeric" style={{ width: 140 }} />;
}
