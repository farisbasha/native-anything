/** Parity badges: a shields.io-style SVG and the shields.io endpoint JSON, both from a v0 report. */
import type { Summary } from './summary.js';

export interface Badge {
  label: string;
  message: string;
  color: string;
}

export const COLORS = {
  green: '#3fb950',
  yellow: '#d29922',
  orange: '#db6d28',
  red: '#e5534b',
  grey: '#8b949e',
};

export function badgeFor(sum: Summary): Badge {
  const api = sum.mode === 'api';
  const label = api ? 'api parity' : 'parity';
  const message = `${sum.pass}/${sum.total}${sum.pass === sum.total && sum.total > 0 ? ' PASS' : ''}`;
  let color = COLORS.red;
  if (sum.total === 0) color = COLORS.grey;
  else if (sum.pass === sum.total) color = COLORS.green;
  else if (sum.pass / sum.total >= 0.8) color = COLORS.yellow;
  else if (sum.pass / sum.total >= 0.4) color = COLORS.orange;
  return { label, message, color };
}

/** https://shields.io/badges/endpoint-badge */
export function shieldsEndpoint(b: Badge): Record<string, unknown> {
  const names: Record<string, string> = {
    [COLORS.green]: 'brightgreen',
    [COLORS.yellow]: 'yellow',
    [COLORS.orange]: 'orange',
    [COLORS.red]: 'red',
    [COLORS.grey]: 'lightgrey',
  };
  return { schemaVersion: 1, label: b.label, message: b.message, color: names[b.color] ?? 'lightgrey' };
}

// Verdana 11px average advance widths, close enough for a flat badge (same approach as shields.io).
const W: Record<string, number> = { ' ': 3.6, '/': 4, '.': 3.4, '-': 4.4 };
const textWidth = (s: string) =>
  [...s].reduce(
    (w, ch) =>
      w + (W[ch] ?? (/[A-Z0-9]/.test(ch) ? 7.4 : /[ilj]/.test(ch) ? 3.1 : /[mw]/.test(ch) ? 10.2 : 6.4)),
    0,
  );

const xml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderBadgeSvg(b: Badge): string {
  const pad = 6;
  const lw = Math.round(textWidth(b.label) + pad * 2);
  const rw = Math.round(textWidth(b.message) + pad * 2);
  const w = lw + rw;
  const title = xml(`${b.label}: ${b.message}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${title}">
<title>${title}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="r"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#555"/><rect x="${lw}" width="${rw}" height="20" fill="${b.color}"/><rect width="${w}" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${lw / 2}" y="15" fill="#010101" fill-opacity=".3">${xml(b.label)}</text><text x="${lw / 2}" y="14">${xml(b.label)}</text>
<text x="${lw + rw / 2}" y="15" fill="#010101" fill-opacity=".3">${xml(b.message)}</text><text x="${lw + rw / 2}" y="14">${xml(b.message)}</text>
</g></svg>
`;
}
