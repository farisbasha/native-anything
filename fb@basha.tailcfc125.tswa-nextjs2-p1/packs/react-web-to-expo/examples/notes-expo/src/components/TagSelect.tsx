import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { bs } from '../theme';
import type { Tag } from '../types';

interface Props {
  placeholder: string;
  /** Accessible name of the input (react-select gets one only when `inputId` matches a label). */
  inputLabel?: string;
  value: Tag[];
  options: Tag[];
  onChange: (tags: Tag[]) => void;
  /** Creatable variant of react-select: typing a new label offers `Create "<label>"`. */
  onCreate?: (label: string) => void;
}

/** react-select (single line, multi) drawn with React Native: control, chips, input, indicators, menu. */
export function TagSelect({ placeholder, inputLabel, value, options, onChange, onCreate }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const free = options.filter((o) => !value.some((v) => v.id === o.id) && o.label.toLowerCase().includes(text.toLowerCase()));
  const canCreate = !!onCreate && text.trim() !== '' && !options.some((o) => o.label.toLowerCase() === text.trim().toLowerCase());

  return (
    <View>
      <View style={s.control} onTouchEnd={() => input.current?.focus()}>
        <View style={s.values}>
          {value.length === 0 && text === '' ? <Text style={s.placeholder}>{placeholder}</Text> : null}
          {value.map((t) => (
            <View key={t.id} style={s.chip}>
              <Text style={s.chipLabel}>{t.label}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${t.label}`}
                onPress={() => onChange(value.filter((v) => v.id !== t.id))}
              >
                <Text style={s.chipX}>{'×'}</Text>
              </Pressable>
            </View>
          ))}
          <TextInput
            ref={input}
            accessibilityLabel={inputLabel}
            value={text}
            onChangeText={setText}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            style={[s.input, { width: Math.max(4, text.length * 9 + 4) }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <View style={s.separator} />
        <Image source={require('../assets/chevron.png')} style={s.chevron} accessibilityElementsHidden />
      </View>
      {open && (free.length > 0 || canCreate) ? (
        <View style={s.menu}>
          {free.map((o) => (
            <Pressable
              key={o.id}
              accessibilityRole="button"
              accessibilityLabel={o.label}
              style={s.option}
              onPress={() => {
                onChange([...value, o]);
                setText('');
              }}
            >
              <Text style={s.optionText}>{o.label}</Text>
            </Pressable>
          ))}
          {canCreate ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Create "${text.trim()}"`}
              style={s.option}
              onPress={() => {
                onCreate?.(text.trim());
                setText('');
              }}
            >
              <Text style={s.optionText}>{`Create "${text.trim()}"`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  control: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: bs.selectBorder,
    borderRadius: 4,
    backgroundColor: bs.white,
  },
  values: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: 2, paddingHorizontal: 8 },
  placeholder: { position: 'absolute', left: 10, fontSize: 16, lineHeight: 24, color: bs.placeholder },
  input: { height: 24, padding: 0, marginHorizontal: 2, fontSize: 16, color: '#333333', includeFontPadding: false },
  separator: { width: 1, alignSelf: 'stretch', marginVertical: 8, backgroundColor: bs.selectBorder },
  chevron: { width: 20, height: 20, marginHorizontal: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', margin: 2, borderRadius: 2, backgroundColor: '#e6e6e6' },
  chipLabel: { fontSize: 13.6, lineHeight: 20, color: '#333333', paddingLeft: 6, paddingVertical: 3 },
  chipX: { fontSize: 16, color: '#333333', paddingHorizontal: 4 },
  menu: { marginTop: 8, borderRadius: 4, backgroundColor: bs.white, elevation: 4, paddingVertical: 4 },
  option: { paddingVertical: 8, paddingHorizontal: 12 },
  optionText: { fontSize: 16, color: bs.body },
});
