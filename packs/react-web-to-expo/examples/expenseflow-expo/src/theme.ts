// Theme tokens of src/index.css, resolved for a 384 dp wide window (every @media rule up to max-width 1100px applies).
// Each number cites its CSS line (index.css of the pinned original) or the pack rule it follows.
import type { TextStyle } from 'react-native';

/** index.css 1: Inter from Google Fonts; bundled with the expo-font config plugin (app.json) as one family, one file per weight. */
export const SANS = 'Inter';

/**
 * `line-height: normal` of Inter as Chrome draws it: hhea ascender 1984 and descender 494 of 2048 units (read from
 * Inter_400Regular.ttf of @expo-google-fonts/inter, PORT-LOG section 4), each side rounded to whole px (Blink rounds ascent and descent).
 * No pack rule for `line-height: normal` exists (PORT-LOG, gaps).
 */
export function normalLine(size: number): number {
  return Math.round((size * 1984) / 2048) + Math.round((size * 494) / 2048);
}
/** Ascent alone (the part of the line above the baseline), for inline icons that sit on the baseline. */
export function ascent(size: number): number {
  return Math.round((size * 1984) / 2048);
}
export function descent(size: number): number {
  return Math.round((size * 494) / 2048);
}

type Weight = 400 | 500 | 600 | 700 | 800;

/** One text style (tw.03 / layout.03: an absolute line height; tw.04: the exact weight; text.08: letter-spacing in dp). */
export function font(size: number, weight: Weight = 400, color: string = C.text, extra: TextStyle = {}): TextStyle {
  return {
    fontFamily: SANS,
    fontSize: size,
    fontWeight: String(weight) as TextStyle['fontWeight'],
    lineHeight: normalLine(size),
    color,
    includeFontPadding: false,
    ...extra,
  };
}

/** Colours, named after their first use in index.css. */
export const C = {
  text: '#172033', // body color (13)
  pageBg: '#f5f7fb', // body background (11)
  white: '#ffffff',
  brand: '#315efb', // .brand-icon (52), .nav-item.active (87), .add-button (193)
  activeBg: '#eef2ff', // .nav-item.active (88), .blue (235)
  navText: '#778196', // .nav-item (81), .card-top (221)
  sidebarBorder: '#e9edf4', // .sidebar border-right (32), .search-box (168), .icon-button (183)
  muted: '#929bad', // .topbar p (152), .search-box (171)
  muted2: '#9aa3b4', // .menu-heading (62), .transaction-details small (330)
  iconBtn: '#657087', // .icon-button (186), .action-button (508)
  cardBorder: '#edf0f5', // .summary-card, .panel (212)
  summaryBorder: '#e5e7eb', // .summary-card later rule (1425, var fallback)
  secondary: '#64748b', // .summary-card p (1456), .summary-card-header (1442)
  green: '#16a36a', // .green (241), .income-color (263)
  greenBg: '#e9f9f0', // .green (240)
  red: '#e35b4e', // .red (246), .expense-color (268)
  redBg: '#fff0ee', // .red (245)
  rowBorder: '#f0f2f6', // .transaction-item border-top (306), td (496)
  iconTile: '#f5f7fb', // .transaction-icon (312)
  track: '#edf0f6', // .progress-track (357)
  actionBg: '#f3f5fa', // .action-button (507)
  exportBorder: '#dce2ec', // .export-button (1152)
  dark2: '#344054', // .export-button color (1155), .modal-form label (1051)
  // user-agent colours (no rule in the pack; PORT-LOG gaps): Chrome's placeholder grey, field text, button face and border
  placeholder: '#757575', // form.07: no ::placeholder rule in index.css, Chrome draws #757575
  fieldText: '#000000', // an input with no `color` of its own (fieldtext)
  buttonFace: '#efefef',
  buttonBorder: '#767676',
};

/** Layout numbers that several screens share. */
export const L = {
  railWidth: 65, // .sidebar width at max-width 700px (395)
  railPadV: 20, // .sidebar padding 20px 8px (396)
  railPadH: 8,
  mainPadV: 22, // .main-content padding 22px 13px at max-width 700px (422)
  mainPadH: 13,
};
