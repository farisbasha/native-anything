// Port of src/components/forms/FormFields.tsx and src/components/forms/useAsyncForm.ts.
// `.gad-field`: grid, gap 6, 13px, weight 600. TextField: a <label> drawn above the <input> (form.01: a Text, then the
// TextInput with the label as its accessible name). `.form-stack input`: min-height 40, 1px border, radius 8, surface, text
// colour, padding 8px 12px, full width; `font: inherit` gives it the field's 13px / 600 at line-height 1.5.
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { useColors } from '../../app/branding';
import { W, font } from '../../theme';

export function TextField({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6, minWidth: 0 }}>
      <Text style={{ ...font(13), fontWeight: W[600], color: c.text, alignSelf: 'flex-start' }}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#757575"
        style={{
          minHeight: 40,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 8,
          backgroundColor: c.surface,
          color: c.text,
          paddingVertical: 8,
          paddingHorizontal: 12,
          ...font(13),
          fontWeight: W[600],
          width: '100%',
        }}
      />
      {error ? <Text style={{ ...font(13), color: c.red }}>{error}</Text> : null}
    </View>
  );
}

export function FormField({ label, children }: { label: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 6, minWidth: 0 }}>
      <Text style={{ ...font(13), fontWeight: W[600], color: c.text, alignSelf: 'flex-start' }}>{label}</Text>
      {children}
    </View>
  );
}

/** useAsyncForm.ts, unchanged except that a press starts the submit (a native form has no submit event). */
export function useAsyncForm<T extends object>(initial: T, save: (value: T) => Promise<unknown>, onSaved: () => void) {
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  function setField<K extends keyof T>(key: K, value: T[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
  }
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await save(values);
      onSaved();
    } catch (issue) {
      setError(issue);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { values, busy, error, setField, submit };
}
