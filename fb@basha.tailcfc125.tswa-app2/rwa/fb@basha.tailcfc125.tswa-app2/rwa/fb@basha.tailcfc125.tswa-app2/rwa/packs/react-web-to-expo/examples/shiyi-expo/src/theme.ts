// Design tokens copied from the web stylesheet (src/styles.css), mobile (max-width: 820px) branch.
import { StyleSheet } from 'react-native';

export const color = {
  ink: '#243042',
  eyebrow: '#63748a',
  note: '#516375',
  smallButton: '#315273',
  white: '#ffffff',
  panelBorder: 'rgba(115, 138, 164, 0.16)',
  panelBg: 'rgba(255, 255, 255, 0.86)',
  question: '#1f314a',
  option: '#22344d',
  optionBorder: '#dce7f2',
  primary: '#2f77b8',
  soft: '#63748a',
  pinyin: '#6b7c90',
};

export const accent = {
  blue: '#dff1ff',
  green: '#e3f8e8',
  pink: '#ffe7f0',
  yellow: '#fff4c7',
  mint: '#dff8f1',
  lavender: '#eee8ff',
} as const;

export const shadow = {
  shadowColor: '#486180',
  shadowOpacity: 0.13,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
};

export const base = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f6f9ff' },
  page: { marginHorizontal: 12, paddingTop: 32, paddingBottom: 56 },
  eyebrow: { marginBottom: 10, color: color.eyebrow, fontSize: 17, fontWeight: '800' },
  h1: { marginBottom: 14, color: color.ink, fontSize: 34, lineHeight: 38.08, fontWeight: '700' },
  smallButton: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: color.white,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    ...shadow,
  },
  smallButtonText: { color: color.smallButton, fontSize: 17, fontWeight: '700' },
  primaryButton: {
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 8,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  primaryButtonText: { color: color.white, fontSize: 20, fontWeight: '800' },
  panel: {
    borderWidth: 1,
    borderColor: color.panelBorder,
    borderRadius: 8,
    backgroundColor: color.panelBg,
    ...shadow,
  },
});
