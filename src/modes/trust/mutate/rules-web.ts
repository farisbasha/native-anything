import type { Operator, Rule } from './types.js';

/** The six classes of porting mistake planted in a web (or app) port: markup, style and text. */
export const WEB_OPERATORS: Operator[] = [
  {
    id: 'spacing-token',
    family: 'web',
    mistake: 'a margin or padding uses the wrong spacing value',
    probe:
      'capture every state at a second viewport and judge geometry (box sizes and gaps) against a per-element budget, not only the page ink',
  },
  {
    id: 'font-weight',
    family: 'web',
    mistake: 'a font weight is one step off (regular for bold, or the reverse)',
    probe: 'compare computed font-weight and font-family per text element in the structure check',
  },
  {
    id: 'swapped-items',
    family: 'web',
    mistake: 'two neighbouring items (links, buttons, menu entries) are in the wrong order',
    probe:
      'compare the reading order of interactive elements in the structure check, with the matcher not allowed to re-pair by text alone',
  },
  {
    id: 'missing-a11y-label',
    family: 'web',
    mistake: 'an accessibility label or alternative text is dropped',
    probe: 'compare the accessible name of every control and image (rwa a11y) in the web proof verdict',
  },
  {
    id: 'colour-token',
    family: 'web',
    mistake: 'a colour uses the wrong token or a slightly different value',
    probe: 'compare computed colours per element in the structure check with a tolerance of 0 for tokens',
  },
  {
    id: 'truncated-text',
    family: 'web',
    mistake: 'a visible text is shortened',
    probe: 'compare the full text of every element, and add states with long content',
  },
];

const CSS = /\.css$/;
const TSX = /\.(?:tsx|jsx)$/;

const bump = (n: number, unit: string): string => {
  if (unit === 'px') return `${Math.round(n + 4)}px`;
  return `${Math.round((n * 1.25 + 0.0001) * 100) / 100}rem`;
};

const WEIGHT_SWAP: Record<string, string> = {
  '300': '400',
  '400': '700',
  '500': '700',
  '600': '400',
  '700': '400',
  bold: 'normal',
  bolder: 'normal',
  normal: 'bold',
};

/** Raises one channel by 24 levels: close enough to look right, far enough to be a different token. */
const nudge = (hex: string): string => {
  const n = Number.parseInt(hex, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const up = (v: number) => (v > 230 ? v - 24 : v + 24);
  const out = (r << 16) | (g << 8) | up(b);
  return out.toString(16).padStart(6, '0');
};

const cutWords = (text: string): string => {
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return `${text.trim().slice(0, Math.ceil(text.trim().length * 0.6))}...`;
  return `${words.slice(0, Math.max(1, Math.ceil(words.length * 0.6))).join(' ')}...`;
};

export const WEB_RULES: Rule[] = [
  // spacing-token
  {
    id: 'css-spacing',
    operator: 'spacing-token',
    files: CSS,
    pattern: /^([ \t]*(?:margin|padding)(?:-(?:top|bottom|left|right))?:\s*)(\d+(?:\.\d+)?)(px|rem)\b/gm,
    replace: (m) => (Number(m[2]) === 0 ? null : `${m[1]}${bump(Number(m[2]), m[3])}`),
  },
  {
    id: 'inline-spacing',
    operator: 'spacing-token',
    files: TSX,
    pattern: /(\b(?:marginTop|marginBottom|paddingTop|paddingBottom):\s*)(\d+)\b/g,
    replace: (m) => `${m[1]}${Number(m[2]) + 4}`,
  },

  // font-weight
  {
    id: 'css-font-weight',
    operator: 'font-weight',
    files: CSS,
    pattern: /^([ \t]*font-weight:\s*)(\d{3}|bold|bolder|normal)\b/gm,
    replace: (m) => (WEIGHT_SWAP[m[2]] ? `${m[1]}${WEIGHT_SWAP[m[2]]}` : null),
  },

  // swapped-items
  {
    id: 'swap-adjacent-elements',
    operator: 'swapped-items',
    files: TSX,
    // routes are matched by specificity, not by order, so a swapped <Route> is not a visible mistake
    pattern: /^([ \t]*)(<(?!Route\b)(\w+)\b[^\n]*(?:\/>|<\/\3>))\n\1(<\3\b[^\n]*(?:\/>|<\/\3>))\n/gm,
    replace: (m) => `${m[1]}${m[4]}\n${m[1]}${m[2]}\n`,
  },
  {
    id: 'swap-adjacent-objects',
    operator: 'swapped-items',
    files: TSX,
    pattern: /^([ \t]*)(\{[^\n]*\},)\n\1(\{[^\n]*\},)\n/gm,
    replace: (m) => `${m[1]}${m[3]}\n${m[1]}${m[2]}\n`,
  },

  // missing-a11y-label
  {
    id: 'aria-label',
    operator: 'missing-a11y-label',
    files: TSX,
    pattern: / aria-label=(?:"[^"\n]*"|\{(?:[^{}\n]|\{[^{}\n]*\})*\})/g,
    replace: () => '',
  },
  {
    id: 'img-alt',
    operator: 'missing-a11y-label',
    files: TSX,
    pattern: / alt=(?:"[^"\n]*"|\{(?:[^{}\n]|\{[^{}\n]*\})*\})/g,
    replace: () => '',
  },

  // colour-token
  {
    id: 'css-hex-colour',
    operator: 'colour-token',
    files: CSS,
    pattern:
      /(^[ \t]*(?:color|background(?:-color)?|border(?:-[a-z]+)?|--[\w-]+):[^;\n]*?#)([0-9a-fA-F]{6})\b/gm,
    replace: (m) => `${m[1]}${nudge(m[2])}`,
  },

  // truncated-text
  {
    id: 'jsx-text-line',
    operator: 'truncated-text',
    files: TSX,
    pattern: /^([ \t]*)([A-Z][A-Za-z ,.'!?-]{14,}[A-Za-z.!?])[ \t]*$/gm,
    replace: (m) => `${m[1]}${cutWords(m[2])}`,
  },
  {
    id: 'placeholder-text',
    operator: 'truncated-text',
    files: TSX,
    pattern: /(\bplaceholder=")([^"\n{}]{12,})(")/g,
    replace: (m) => `${m[1]}${cutWords(m[2])}${m[3]}`,
  },
];
