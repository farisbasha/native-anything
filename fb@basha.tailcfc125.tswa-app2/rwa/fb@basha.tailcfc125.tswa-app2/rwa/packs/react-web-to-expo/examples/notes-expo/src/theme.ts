import { StyleSheet } from 'react-native';

/** Bootstrap 5.3 tokens the web original uses (read from the computed styles of the web capture). */
export const bs = {
  body: '#212529',
  primary: '#0d6efd',
  secondary: '#6c757d',
  danger: '#dc3545',
  border: '#dee2e6',
  white: '#ffffff',
  placeholder: '#808080',
  selectBorder: '#cccccc',
};

/** Type scale at a 384 dp wide phone: `calc(1.375rem + 1.5vw)` is 27.76 px, `calc(1.275rem + .3vw)` is 21.552 px. */
export const type = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 24, color: bs.body },
  h1: { fontSize: 27.76, lineHeight: 27.76 * 1.2, fontWeight: '500', color: bs.body },
  h4: { fontSize: 21.552, lineHeight: 21.552 * 1.2, fontWeight: '500', color: bs.body },
  fs5: { fontSize: 20, lineHeight: 30, color: bs.body },
});
