// Shared pieces of index.css: cards, panels, headings, buttons, fields, the progress bar and the dialog backdrop.
// Every number cites its index.css line; the media rules for 384 px are applied (summary-card padding 16 at 600 px, and so on).
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Check, type LucideIcon } from 'lucide-react-native';
import { C, font, normalLine } from '../theme';

// ---------------------------------------------------------------------------------------------------------------------------------
// Cards and panels

/** `.summary-card` as it computes at 384 px: the later rule (1423-1430) wins over 209-215, padding 16 from the 600 px rule (1473-1475). */
export const summaryCard: ViewStyle = {
  backgroundColor: C.white,
  borderWidth: 1,
  borderColor: C.summaryBorder,
  borderRadius: 12,
  padding: 16,
  minWidth: 0,
};

/** `.panel` (209-215): white, 1px #edf0f5, radius 13, padding 23. */
export const panel: ViewStyle = {
  backgroundColor: C.white,
  borderWidth: 1,
  borderColor: C.cardBorder,
  borderRadius: 13,
  padding: 23,
};

/** `.summary-card h2`: 24px bold (1447-1452) with the letter-spacing -1px of the first rule (249-253), margin 16px 0 6px. */
export const summaryH2: TextStyle = { ...font(24, 700, C.text, { letterSpacing: -1 }), marginTop: 16, marginBottom: 6 };
/** `.summary-card p` (1454-1459): #64748b, 12px, margin 0 (it wins over `.summary-card > p` 255-259: same specificity, later). */
export const summaryP: TextStyle = font(12, 400, C.secondary);

/** `.card-top` (217-224): a row, space-between, centred, #778196, 13px, 500. */
export function CardTop({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={font(13, 500, C.navText)}>{label}</Text>
      {children}
    </View>
  );
}

/** `.summary-icon` (226-232) with `.blue` / `.green` / `.red` (234-247): 40 x 40, radius 10, centred. */
export function SummaryIcon({ icon: Icon, tone, size = 20 }: { icon: LucideIcon; tone: 'blue' | 'green' | 'red'; size?: number }) {
  const t = TONES[tone];
  return (
    <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size} color={t.fg} />
    </View>
  );
}
export const TONES = {
  blue: { bg: C.activeBg, fg: C.brand },
  green: { bg: C.greenBg, fg: C.green },
  red: { bg: C.redBg, fg: C.red },
};

/** `.panel-header` (277-282): a row, space-between, centred, margin-bottom 23; h3 15px bold (284), p #929bad 13px, margin-top 7 (150-155). */
export function PanelHeader({ title, text, icon, mb = 23 }: { title: string; text?: string; icon?: ReactNode; mb?: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: mb }}>
      <View style={{ flexShrink: 1 }}>
        <Text accessibilityRole="header" style={font(15, 700)}>{title}</Text>
        {text ? <Text style={[font(13, 400, C.muted), { marginTop: 7 }]}>{text}</Text> : null}
      </View>
      {icon}
    </View>
  );
}

/** `.empty-message` (520-525): #929bad, centred, padding 35, 13px. */
export const emptyMessage: TextStyle = { ...font(13, 400, C.muted), textAlign: 'center', padding: 35 };

/** `.progress-track` / `.progress-fill` (354-366): 100 % wide, 9 high, #edf0f6, radius 20; the fill #315efb. */
export function ProgressTrack({ pct, color = C.brand, label }: { pct: number; color?: string; label?: string }) {
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      accessibilityValue={label ? { min: 0, max: 100, now: Math.round(pct) } : undefined}
      style={{ width: '100%', height: 9, backgroundColor: C.track, borderRadius: 20, overflow: 'hidden' }}
    >
      <View style={{ width: `${Math.max(0, Math.min(pct, 100))}%`, height: '100%', backgroundColor: color, borderRadius: 20 }} />
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Page headings

/**
 * `.transactions-heading` (437-453) at 600 px (588-594): a column, items stretched, gap 15, margin-bottom 25; h1 27px bold
 * (UA weight), p #929bad 13px, margin-top 7. Reports keeps its items at the start (1407-1410): `align`.
 */
export function PageHeading({ title, text, children, align = 'stretch' }: { title: string; text: string; children?: ReactNode; align?: 'stretch' | 'flex-start' }) {
  return (
    <View style={{ gap: 15, marginBottom: 25, alignItems: align }}>
      <View>
        <Text accessibilityRole="header" style={font(27, 700)}>{title}</Text>
        <Text style={[font(13, 400, C.muted), { marginTop: 7 }]}>{text}</Text>
      </View>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Buttons

/** `.add-button` (189-200): a flex row, centred, gap 8, #315efb, white, padding 12px 16px, radius 9, 12px 600. */
export function AddButton({ label, icon: Icon, iconSize, onPress, center, style }: { label: string; icon?: LucideIcon; iconSize?: number; onPress: () => void; center?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: center ? 'center' : 'flex-start', // .submit-button: justify-content center (583-586)
          gap: 8,
          backgroundColor: C.brand,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: 9,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={iconSize ?? 18} color={C.white} /> : null}
      <Text style={font(12, 600, C.white)}>{label}</Text>
    </Pressable>
  );
}

/**
 * `.export-button` (1146-1160): inline-flex, centred, gap 8, padding 11px 18px, 1px #dce2ec, radius 8, white, #344054, 14px 600.
 * `disabled` (button:disabled 663-666 and .export-button:disabled 1168-1171): opacity 0.5.
 */
export function ExportButton({ label, icon: Icon, iconSize = 16, onPress, disabled, style }: { label: string; icon?: LucideIcon; iconSize?: number; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: 'flex-start',
          gap: 8,
          paddingVertical: 11,
          paddingHorizontal: 18,
          borderWidth: 1,
          borderColor: C.exportBorder,
          borderRadius: 8,
          backgroundColor: C.white,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={iconSize} color={C.dark2} /> : null}
      <Text style={font(14, 600, C.dark2)}>{label}</Text>
    </Pressable>
  );
}

/**
 * A `<button>` with no author style but `* { padding: 0 }` (3-7) and `font: inherit` (15-18): Chrome's user-agent button, 2px border,
 * button face, black text, 16px Inter. The pack has no rule for the user-agent button (PORT-LOG gaps); colours from Chrome's UA sheet.
 * Its content is an 18 px icon on the text baseline and the text: the line box is the icon above the baseline plus the font's descent.
 */
export function PlainButton({ label, icon: Icon, onPress }: { label: string; icon?: LucideIcon; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'flex-end', borderWidth: 2, borderColor: C.buttonBorder, backgroundColor: C.buttonFace }}
    >
      {Icon ? (
        // the icon's bottom sits on the baseline: it is lifted by the descent of the 16 px line (theme.descent)
        <View style={{ marginBottom: 4 }}>
          <Icon size={18} color={C.fieldText} />
        </View>
      ) : null}
      <Text style={font(16, 400, C.fieldText)}>{label}</Text>
    </Pressable>
  );
}

/** `.action-button` (505-514): no border, #f3f5fa, #657087, padding 8, radius 7, inline-flex centred. */
export function ActionButton({ label, children, onPress, color = C.iconBtn }: { label: string; children: ReactNode; onPress: () => void; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ backgroundColor: C.actionBg, padding: 8, borderRadius: 7, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}
    >
      {children}
    </Pressable>
  );
}
export { C as COLORS };

// ---------------------------------------------------------------------------------------------------------------------------------
// Fields

export type FieldLook = {
  fontSize: number;
  weight?: 400 | 600;
  color: string;
  padV: number;
  padH: number;
  border: string;
  radius: number;
  minHeight?: number;
  /** border width; 1 unless the field keeps the user-agent border */
  bw?: number;
};

/** The height of a one-line field: its `line-height: normal` plus padding and border (no `height` in the CSS). */
function fieldHeight(f: FieldLook, extra = 0): number {
  return Math.max(normalLine(f.fontSize) + 2 * f.padV + 2 * (f.bw ?? 1) + extra, f.minHeight ?? 0);
}

function fieldStyle(f: FieldLook, extra = 0): TextStyle {
  return {
    ...font(f.fontSize, f.weight ?? 400, f.color),
    lineHeight: undefined,
    height: fieldHeight(f, extra),
    paddingVertical: 0,
    paddingHorizontal: f.padH,
    borderWidth: f.bw ?? 1,
    borderColor: f.border,
    borderRadius: f.radius,
    backgroundColor: C.white,
    textAlignVertical: 'center',
  };
}

/** form.02 / form.03 / form.07: a text field; the placeholder is never a Text; placeholderTextColor always set. */
export function Field({ look, label, placeholder, value, onChangeText, keyboardType, style }: { look: FieldLook; label?: string; placeholder?: string; value: string; onChangeText: (v: string) => void; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; style?: StyleProp<TextStyle> }) {
  return (
    <TextInput
      accessibilityLabel={label ?? placeholder}
      placeholder={placeholder}
      placeholderTextColor={C.placeholder}
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      style={[fieldStyle(look), style]}
    />
  );
}

/**
 * form.05: `<input type="date">` as a field that shows its value (`yyyy-mm-dd`, the value the web lists); Chrome draws "mm/dd/yyyy" when empty,
 * here the placeholder in the field's colour. Typing "mm/dd/yyyy" or "yyyy-mm-dd" sets the date. No native picker (PORT-LOG gaps).
 */
export function DateField({ look, label, value, onChange, style }: { look: FieldLook; label?: string; value: string; onChange: (v: string) => void; style?: StyleProp<TextStyle> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (text: string) => {
    setDraft(null);
    const t = text.trim();
    if (!t) return onChange('');
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
    const iso = us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : t;
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(`${iso}T00:00:00Z`))) onChange(iso);
  };
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder="mm/dd/yyyy"
      placeholderTextColor={look.color}
      value={draft ?? value}
      onChangeText={setDraft}
      onEndEditing={(e) => commit(e.nativeEvent.text)}
      style={[fieldStyle(look), style]}
    />
  );
}

/**
 * form.05: a `<select>` as a read-only field that shows the selected option's text, with the web's accessible name (none when the select
 * has no label). A tap opens the options below it. The web lists a select as a textbox with no text, as a read-only TextInput is.
 */
export function SelectField<V extends string>({ look, label, value, options, onChange, style }: { look: FieldLook; label?: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; style?: StyleProp<TextStyle> }) {
  const [open, setOpen] = useState(false);
  const shown = options.find((o) => o.value === value)?.label ?? '';
  return (
    <View>
      <TextInput
        accessibilityLabel={label}
        editable={false}
        value={shown}
        onPressIn={() => setOpen((o) => !o)}
        style={[fieldStyle(look), style]}
      />
      {open ? (
        <View style={{ borderWidth: 1, borderColor: look.border, borderRadius: look.radius, backgroundColor: C.white, marginTop: 2 }}>
          {options.map((o) => (
            <Pressable
              key={o.value}
              accessibilityRole="menuitem"
              accessibilityLabel={o.label}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
              style={{ paddingVertical: 8, paddingHorizontal: look.padH }}
            >
              <Text style={font(look.fontSize, 400, o.value === value ? C.brand : look.color)}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** form.06: a checkbox as Chrome draws it (13 x 13, border #767676, filled #0075ff with a white tick); `* { margin: 0 }` removes its UA margin. */
export function Checkbox({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={{
        width: 13,
        height: 13,
        borderRadius: 2,
        borderWidth: checked ? 0 : 1,
        borderColor: '#767676',
        backgroundColor: checked ? '#0075ff' : C.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? <Check size={11} color={C.white} strokeWidth={3} /> : null}
    </Pressable>
  );
}

// Field looks from index.css
/** `.transaction-modal input` (571-576) with `font: inherit` (15-18): 1px #e9edf4, radius 8, padding 12, 16px, field text black. */
export const modalInput: FieldLook = { fontSize: 16, color: C.fieldText, padV: 12, padH: 12, border: C.sidebarBorder, radius: 8 };
/** `.transaction-modal select` (462-469): 1px #e9edf4, radius 9, padding 11, white, #657087; the UA select font size 13.333px (font-family only is inherited, 650-654). */
export const modalSelect: FieldLook = { fontSize: 13.333, color: C.iconBtn, padV: 11, padH: 11, border: C.sidebarBorder, radius: 9 };
/** An `<input>` with no author style but `font: inherit` (15-18) and `* { padding: 0 }`: 16px, the user-agent 2px border, black text. */
export const uaInput: FieldLook = { fontSize: 16, color: C.fieldText, padV: 0, padH: 0, border: C.buttonBorder, radius: 0, bw: 2 };

// ---------------------------------------------------------------------------------------------------------------------------------
// Dialogs

/**
 * `.modal-overlay` as it computes (the later rule 983-993 wins over 527-536): fixed, inset 0, a centred flex box, padding 20,
 * rgba(20, 29, 47, 0.48). The `backdrop-filter: blur(3px)` has no tested mapping in the pack and is not drawn (PORT-LOG gaps).
 * stack.09: an overlay over the app area, centred with flex.
 */
export function Backdrop({ children }: { children: (maxHeight: number) => ReactNode }) {
  const [h, setH] = useState(0);
  return (
    <View
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
      style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20, 29, 47, 0.48)', padding: 20, alignItems: 'center', justifyContent: 'center' }]}
    >
      {h > 0 ? children(h * 0.9) : null}
    </View>
  );
}

/**
 * `.transaction-modal` (538-546): white, 100 % wide up to 460, `max-height: 90vh`, `overflow-y: auto`, padding 25, radius 14.
 * form.11: the body is a ScrollView with the same maximum height (a share of the app area), the submit button inside it.
 */
export function TransactionModal({ title, closeLabel, closeContent, onClose, children }: { title: string; closeLabel: string; closeContent: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <Backdrop>
      {(maxHeight) => (
        <View style={{ width: '100%', maxWidth: 460, maxHeight, backgroundColor: C.white, borderRadius: 14, overflow: 'hidden' }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 25 }} keyboardShouldPersistTaps="handled">
            {/* .modal-heading (548-557): a row, space-between, centred, margin-bottom 22; h2 19px bold */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
              <Text accessibilityRole="header" style={font(19, 700)}>{title}</Text>
              <ActionButton label={closeLabel} onPress={onClose}>
                {closeContent}
              </ActionButton>
            </View>
            {/* .transaction-modal form (559-563): a column, gap 10 */}
            <View style={{ gap: 10 }}>{children}</View>
          </ScrollView>
        </View>
      )}
    </Backdrop>
  );
}

/** `.transaction-modal label` (565-569): 12px 600, margin-top 7 (the form's gap 10 adds to it). */
export function ModalLabel({ children }: { children: string }) {
  return <Text style={[font(12, 600), { marginTop: 7 }]}>{children}</Text>;
}

/** `.form-error` as it computes (the later rule 1077-1081 wins over 732-736): #d92d3f, 13px, margin-top 12. */
export const formError: TextStyle = { ...font(13, 400, '#d92d3f'), marginTop: 12 };

// ---------------------------------------------------------------------------------------------------------------------------------
// Tables

export interface Column {
  key: string;
  header: ReactNode;
  cells: ReactNode[];
}

/**
 * A `<table>` in an `overflow-x: auto` wrapper (475-477, 1342-1345): a horizontal ScrollView. Auto table layout gives each column the
 * width of its widest cell (cells are `white-space: nowrap`), so the table is drawn column by column; every row has one height, from
 * the CSS (padding + the tallest cell content + the 1 px bottom border). A row spanning every column (`colSpan`) goes below the columns.
 * When the columns are narrower than the wrapper, the web spreads the rest over them in proportion; this port gives it to the last
 * column (PORT-LOG gaps).
 */
export function Table({ columns, headerHeight, rowHeight, padH, headBorder, rowBorder, spanRow }: { columns: Column[]; headerHeight: number; rowHeight: number; padH: number; headBorder: string; rowBorder: string; spanRow?: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
      <View style={{ flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', flexGrow: 1 }}>
          {columns.map((col, i) => (
            <View key={col.key} style={{ flexGrow: i === columns.length - 1 ? 1 : 0 }}>
              <View style={{ height: headerHeight, paddingHorizontal: padH, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: headBorder }}>{col.header}</View>
              {col.cells.map((cell, r) => (
                <Fragment key={r}>
                  <View style={{ height: rowHeight, paddingHorizontal: padH, justifyContent: 'center', alignItems: 'flex-start', borderBottomWidth: 1, borderBottomColor: rowBorder }}>{cell}</View>
                </Fragment>
              ))}
            </View>
          ))}
        </View>
        {spanRow}
      </View>
    </ScrollView>
  );
}
