import type { AssessReport } from './assess.js';

/** One model feeds the terminal card, the Markdown report and the SVG, so they never disagree. */
export interface CardModel {
  title: string;
  name: string;
  subtitle: string;
  stats: { value: string; label: string }[];
  sections: { heading: string; lines: string[] }[];
  footer: string;
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

export function cardModel(r: AssessReport): CardModel {
  const c = r.counts;
  const approx = c.approximate ? '~' : '';
  const unitLabel = plural(c.units, c.unit.replace(/s$/, ''), c.unit);
  const nativeKind = r.project.kind === 'expo' || r.project.kind === 'react-native';
  const stats = [
    { value: `${approx}${c.units}`, label: unitLabel },
    { value: String(c.dependencies), label: plural(c.dependencies, 'dependency', 'dependencies') },
  ];
  if (r.project.kind === 'unknown')
    stats.splice(0, stats.length, { value: '?', label: 'framework not recognised' });
  else if (r.effort.length || r.risks.length)
    stats.push({
      value: String(r.risks.length),
      label: nativeKind
        ? `risky native ${plural(r.risks.length, 'module', 'modules')}`
        : `${plural(r.risks.length, 'package', 'packages')} to replace`,
    });
  else for (const e of c.extra.slice(0, 1)) stats.push({ value: String(e.count), label: e.label });

  const sections: CardModel['sections'] = [];
  if (r.web && r.project.kind === 'next') {
    const w = r.web.counts;
    stats.splice(
      0,
      stats.length,
      { value: String(w.pages), label: plural(w.pages, 'page', 'pages') },
      { value: String(w.apiOperations), label: plural(w.apiOperations, 'API operation', 'API operations') },
      { value: String(w.serverActions), label: plural(w.serverActions, 'server action', 'server actions') },
    );
  }
  if (r.web) {
    const pages = r.web.routes.filter((x) => x.kind === 'page');
    const api = r.web.routes.filter((x) => x.kind === 'api');
    const lines = [
      ...pages.slice(0, 5).map((x) => `${x.route} (${x.rendering})`),
      ...(pages.length > 5 ? [`+${pages.length - 5} more pages (rwa routes . or --json)`] : []),
      ...api.slice(0, 5).map((x) => `${(x.methods ?? []).join(',')} ${x.route}`),
      ...(api.length > 5 ? [`+${api.length - 5} more API routes`] : []),
    ];
    if (lines.length) sections.push({ heading: 'ROUTES', lines });
    if (r.project.kind === 'next') {
      const k = r.web.counts;
      sections.push({
        heading: 'BACKEND VS FRONT END',
        lines: [
          `Backend: ${r.web.split.backend.join('; ')}`,
          `Front end: ${r.web.split.frontend.join('; ')}${
            r.web.adapter.routers.includes('app')
              ? `; ${k.clientComponents} client components, ${k.componentsWithoutDirective} without "use client"`
              : ''
          }`,
        ],
      });
    }
    sections.push({
      heading: 'REWRITE PATHS (none proven on a real app yet)',
      lines: r.web.paths.map(
        (p) =>
          `${p.title}: ${p.pack ? `pack ${p.pack.id} (${p.pack.status})` : 'no pack yet'}. Check with ${p.verify.split(' (')[0]}`,
      ),
    });
  }
  if (r.risks.length) {
    const shown = r.risks.slice(0, 6).map((k) => `${k.package} [${k.effort}] -> ${k.equivalent}`);
    if (r.risks.length > 6) shown.push(`+${r.risks.length - 6} more (see --json or --md)`);
    sections.push({ heading: nativeKind ? 'RISKY NATIVE MODULES' : 'PACKAGES TO REPLACE', lines: shown });
  }
  sections.push({
    heading: 'ROUGH EFFORT (hands-on hours, one developer)',
    lines: r.effort.length
      ? r.effort.map(
          (e) =>
            `${e.label}: ${e.size}, about ${e.hoursLow}-${e.hoursHigh} h. ${e.pack ? `Pack ${e.pack.id} (${e.pack.status}).` : 'No pack yet.'}`,
        )
      : ['No estimate for this stack yet (detection and counts only).'],
  });
  sections.push({
    heading: 'PACKS FOR THIS SOURCE',
    lines: r.packs.length ? r.packs.map((p) => `${p.id} (${p.status}) to ${p.to}`) : ['none yet'],
  });
  sections.push({ heading: 'NEXT', lines: r.nextSteps.map((s) => `- ${s}`) });
  if (r.notes.length) sections.push({ heading: 'NOTES', lines: r.notes.map((s) => `- ${s}`) });

  const where = r.project.foundIn === '.' ? '' : ` (in ${r.project.foundIn})`;
  return {
    title: 'rewrite-anything: portability card',
    name: r.project.name,
    subtitle: `${r.project.versions.length ? r.project.versions.join(', ') : r.project.label}${where}`,
    stats,
    sections,
    footer: 'Estimates are rough. Nothing was built or run.',
  };
}

// -------------------------------------------------------------------------------------------
// text helpers
// -------------------------------------------------------------------------------------------

/** Word wrap; a word longer than the width is cut. Continuation lines are indented by `indent`. */
export function wrap(text: string, width: number, indent = 2): string[] {
  const lead = /^(\s*- )/.exec(text)?.[1] ?? '';
  const out: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while ([...word].length > width) {
      const cut = [...word].slice(0, width).join('');
      if (line) {
        out.push(line);
        line = '';
      }
      out.push(cut);
      word = [...word].slice(width).join('');
    }
    if (!line) line = word;
    else if ([...line].length + 1 + [...word].length <= width) line += ` ${word}`;
    else {
      out.push(line);
      line = ' '.repeat(Math.max(indent, lead.length)) + word;
    }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}

const len = (s: string): number => [...s].length;
const padEnd = (s: string, n: number): string => s + ' '.repeat(Math.max(0, n - len(s)));

// -------------------------------------------------------------------------------------------
// terminal card
// -------------------------------------------------------------------------------------------

export function renderCard(r: AssessReport, width = 72): string {
  const m = cardModel(r);
  const inner = width - 4;
  const row = (s: string) => `│ ${padEnd(s, inner)} │`;
  const rule = (l: string, rr: string) => `${l}${'─'.repeat(width - 2)}${rr}`;
  const out: string[] = [rule('╭', '╮'), row(m.title), rule('├', '┤'), row(m.name)];
  for (const l of wrap(m.subtitle, inner)) out.push(row(l));
  out.push(row(''));
  out.push(row(m.stats.map((s) => `${s.value} ${s.label}`).join('    ')));
  for (const s of m.sections) {
    out.push(rule('├', '┤'), row(s.heading));
    for (const l of s.lines) for (const w of wrap(l, inner - 2)) out.push(row(`  ${w}`));
  }
  out.push(rule('├', '┤'), row(m.footer), rule('╰', '╯'));
  return `${out.join('\n')}\n`;
}

// -------------------------------------------------------------------------------------------
// Markdown
// -------------------------------------------------------------------------------------------

const cell = (s: string): string => s.replace(/\|/g, '\\|');

export function renderMarkdown(r: AssessReport): string {
  const m = cardModel(r);
  const out: string[] = [`# Portability card: ${r.project.name}`, '', `${m.subtitle}.`, ''];
  out.push(m.stats.map((s) => `**${s.value}** ${s.label}`).join(' · '), '');
  if (r.project.alsoFound.length) out.push(`Also found: ${r.project.alsoFound.join(', ')}.`, '');
  if (r.risks.length) {
    out.push(
      `## ${r.project.kind === 'expo' || r.project.kind === 'react-native' ? 'Risky native modules' : 'Packages to replace'}`,
      '',
    );
    out.push('| Package | Effort | Equivalent | Note |', '| --- | --- | --- | --- |');
    for (const k of r.risks)
      out.push(`| \`${cell(k.package)}\` | ${k.effort} | ${cell(k.equivalent)} | ${cell(k.note)} |`);
    out.push('');
  }
  if (r.web) {
    out.push('## Routes', '');
    out.push(
      `Found by static analysis of ${r.web.adapter.id}${r.web.adapter.version ? ` ${r.web.adapter.version}` : ''} (${r.web.adapter.routers.join(' + ') || 'no router'}). Full list with file:line: \`rwa routes . --json\`.`,
      '',
    );
    out.push('| Kind | Route | Detail | Where |', '| --- | --- | --- | --- |');
    for (const x of r.web.routes)
      out.push(
        `| ${x.kind} | \`${cell(x.route)}\` | ${x.kind === 'api' ? (x.methods ?? []).join(', ') : (x.rendering ?? '')} | \`${x.file}:${x.line}\` |`,
      );
    out.push('', '## Backend vs front end', '');
    if (r.web.split.backend.length)
      out.push('**Backend**', '', ...r.web.split.backend.map((s) => `- ${s}`), '');
    out.push('**Front end**', '', ...r.web.split.frontend.map((s) => `- ${s}`), '');
    out.push(
      '## Rewrite paths',
      '',
      'No path below is proven on a real app yet: "proven" needs a committed, CI-reproduced parity report.',
      '',
    );
    out.push('| Path | Side | Pack | Check with | Note |', '| --- | --- | --- | --- | --- |');
    for (const p of r.web.paths)
      out.push(
        `| ${cell(p.title)} | ${p.side} | ${p.pack ? `${p.pack.id} (${p.pack.status})` : 'none yet'} | ${cell(p.verify)} | ${cell(p.note)} |`,
      );
    out.push('');
  }
  out.push('## Rough effort', '');
  if (r.effort.length) {
    out.push('| Target | Size | Hours (rough) | Pack | Basis |', '| --- | --- | --- | --- | --- |');
    for (const e of r.effort)
      out.push(
        `| ${cell(e.label)} | ${e.size} | ${e.hoursLow}-${e.hoursHigh} | ${e.pack ? `${e.pack.id} (${e.pack.status})` : 'none yet'} | ${cell(e.basis.join('; '))} |`,
      );
    out.push('', r.effortNote, ...(r.web ? ['', r.web.effortNote] : []), '');
  } else out.push('No estimate for this stack yet (detection and counts only).', '');
  out.push('## Packs for this source', '');
  if (r.packs.length)
    for (const p of r.packs)
      out.push(
        `- [${p.id}](${p.url}): ${p.title}, ${p.status}${p.shipped ? '' : ' (not in the npm package; see the repository)'}`,
      );
  else out.push('None yet.');
  out.push('', '## Next', '', ...r.nextSteps.map((s) => `- ${s}`), '');
  if (r.notes.length) out.push('## Notes', '', ...r.notes.map((s) => `- ${s}`), '');
  out.push(`_${m.footer} Generated by \`rwa assess\`._`, '');
  return out.join('\n');
}

// -------------------------------------------------------------------------------------------
// SVG card (self-contained: no external fonts, images or logos; deterministic)
// -------------------------------------------------------------------------------------------

export const xmlEscape = (s: string): string =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

export function renderSvg(r: AssessReport): string {
  const m = cardModel(r);
  const W = 960;
  const PAD = 44;
  const COLS = 86;
  const body: string[] = [];
  let y = PAD + 8;
  const text = (s: string, x: number, size: number, fill: string, weight = 400) =>
    body.push(
      `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" xml:space="preserve">${xmlEscape(s)}</text>`,
    );
  text(m.title, PAD, 15, '#61DAFB', 700);
  y += 46;
  for (const l of wrap(m.name, 52)) {
    text(l, PAD, 34, '#F3F4F6', 700);
    y += 42;
  }
  y -= 8;
  for (const l of wrap(m.subtitle, COLS)) {
    text(l, PAD, 16, '#9CA3AF');
    y += 24;
  }
  y += 14;
  const bw = (W - PAD * 2 - 24 * (m.stats.length - 1)) / m.stats.length;
  for (const [i, s] of m.stats.entries()) {
    const x = PAD + i * (bw + 24);
    body.push(`<rect x="${x}" y="${y}" width="${bw}" height="86" rx="12" fill="#111827" stroke="#1F2937"/>`);
    const keep = y;
    y = keep + 44;
    text(s.value, x + 18, 36, '#F3F4F6', 700);
    y = keep + 70;
    text(s.label, x + 18, 14, '#9CA3AF');
    y = keep;
  }
  y += 86 + 34;
  for (const s of m.sections) {
    text(s.heading, PAD, 13, '#61DAFB', 700);
    y += 24;
    for (const l of s.lines)
      for (const w of wrap(l, COLS - 2)) {
        text(w, PAD + 8, 15, '#E5E7EB');
        y += 22;
      }
    y += 14;
  }
  y += 4;
  text(m.footer, PAD, 13, '#6B7280');
  const H = y + PAD - 12;
  const desc = `${m.name}: ${m.stats.map((s) => `${s.value} ${s.label}`).join(', ')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${xmlEscape(m.title)}</title>
<desc id="d">${xmlEscape(desc)}</desc>
<rect width="${W}" height="${H}" rx="18" fill="#0B0F14"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="none" stroke="#1F2937" stroke-width="2"/>
${body.join('\n')}
</svg>
`;
}
