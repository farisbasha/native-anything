// The README's "verified packs" badge, written by `node build.mjs facts` from the ledger snapshot and checked by `npm run check`.
// Same flat style as the match badges of `rwa badge` (src/core/ci/badge.ts); kept here so the brand build needs no CLI build.
const W = { ' ': 3.6 };
const width = (s) => [...s].reduce((w, ch) => w + (W[ch] ?? (/[A-Z0-9]/.test(ch) ? 7.4 : /[ilj]/.test(ch) ? 3.1 : /[mw]/.test(ch) ? 10.2 : 6.4)), 0);
export function verifiedBadge(n, color = '#1D44D8') {
  const label = 'verified packs';
  const msg = String(n);
  const lw = Math.round(width(label) + 12);
  const rw = Math.round(width(msg) + 12);
  const w = lw + rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${label}: ${msg}">
<title>${label}: ${msg}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="r"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#555"/><rect x="${lw}" width="${rw}" height="20" fill="${color}"/><rect width="${w}" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${lw / 2}" y="15" fill="#010101" fill-opacity=".3">${label}</text><text x="${lw / 2}" y="14">${label}</text>
<text x="${lw + rw / 2}" y="15" fill="#010101" fill-opacity=".3">${msg}</text><text x="${lw + rw / 2}" y="14">${msg}</text>
</g></svg>
`;
}
