import type { Inventory, ModuleUse, RouteInfo } from './scan.js';

const esc = (s: string): string => s.replace(/\|/g, '\\|');
const code = (s: string): string => `\`${esc(s)}\``;

function table(head: string[], rows: string[][]): string {
  if (rows.length === 0) return '_none_\n';
  const lines = [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`];
  for (const r of rows) lines.push(`| ${r.join(' | ')} |`);
  return `${lines.join('\n')}\n`;
}

function routeRow(r: RouteInfo): string[] {
  const where = [r.layout, r.group].filter(Boolean).join(' / ');
  return [
    code(r.route),
    code(r.file),
    [...r.dynamic, ...r.query.map((q) => (q.endsWith('?') ? `?${q.slice(0, -1)} (optional)` : `?${q}`))].join(
      ', ',
    ) || '-',
    where ? esc(where) : '-',
    `${r.difficulty}/5`,
    r.needsFixture ? 'yes' : 'no',
  ];
}

function moduleRow(m: ModuleUse): string[] {
  const used = m.usedBy.length
    ? m.usedBy.map((r) => code(r)).join(', ')
    : m.usedInLayouts
      ? 'layouts only'
      : 'package.json only';
  return [code(m.package), esc(m.swiftui), m.effort, used];
}

const EFFORT_RANK: Record<string, number> = { hard: 0, medium: 1, easy: 2, drop: 3 };

/** Markdown report for `inventory.md`: what to port, in which order, and what it will cost. */
export function renderMarkdown(inv: Inventory): string {
  const out: string[] = [];
  const versions = [
    inv.expoSdk && `Expo SDK ${inv.expoSdk}`,
    inv.reactNative && `React Native ${inv.reactNative}`,
  ].filter(Boolean);
  out.push(`# Inventory: ${inv.name}`, '');
  const unmapped = inv.modules.filter((m) => m.status === 'unmapped-native').length;
  out.push(
    `${inv.framework} app, ${inv.routes.length} screens, ${inv.modules.length} dependencies (${unmapped} unmapped native)` +
      `${versions.length ? `, ${versions.join(', ')}` : ''}` +
      `${inv.bundleId ? `, bundle id ${code(inv.bundleId)}` : ''}` +
      `${inv.schemes.length ? `, scheme ${inv.schemes.map((s) => code(`${s}://`)).join(' ')}` : ', no URL scheme'}.`,
    '',
  );

  out.push('## Routes', '');
  if (inv.routesDir) out.push(`Routes folder: ${code(inv.routesDir)}`, '');
  if (inv.navigators.length) out.push(`Navigators: ${inv.navigators.join(', ')}`, '');
  out.push(
    table(
      ['Route', 'File', 'Dynamic', 'Layout / group', 'Difficulty', 'Needs fixture'],
      inv.routes.map(routeRow),
    ),
  );
  if (inv.layouts.length) out.push(`Layouts (not routes): ${inv.layouts.map((l) => code(l)).join(', ')}`, '');
  for (const n of inv.notes) out.push(`- ${n}`);
  if (inv.notes.length) out.push('');

  out.push('## Deep links', '');
  if (inv.schemes.length === 0) out.push('No URL scheme found: deep links are not available.', '');
  else {
    out.push(`Schemes: ${inv.schemes.map((s) => code(`${s}://`)).join(', ')}`, '');
    const urls = inv.routes.filter((r) => r.exampleUrl && r.deepLinkable);
    out.push(
      table(
        ['Route', 'Example URL'],
        urls.map((r) => [code(r.route), code(r.exampleUrl as string)]),
      ),
    );
  }

  out.push('## Screen details', '');
  for (const r of inv.routes) {
    out.push(`### ${code(r.route)}`, '');
    out.push(`- file: ${code(r.file)}, ${r.lines} lines in ${r.components.length + 1} files`);
    out.push(
      `- difficulty ${r.difficulty}/5: ${r.difficultyReasons.length ? r.difficultyReasons.join('; ') : 'no special signals'}`,
    );
    if (r.components.length) out.push(`- components: ${r.components.map((c) => code(c)).join(', ')}`);
    if (r.packages.length) out.push(`- packages: ${r.packages.join(', ')}`);
    if (r.rnCore.length) out.push(`- react-native: ${r.rnCore.join(', ')}`);
    out.push('');
  }

  out.push('## Native modules', '');
  const mods = [...inv.modules].sort(
    (a, b) =>
      Number(b.usedBy.length > 0) - Number(a.usedBy.length > 0) ||
      EFFORT_RANK[a.effort] - EFFORT_RANK[b.effort] ||
      a.package.localeCompare(b.package),
  );
  out.push(table(['Package', 'SwiftUI equivalent', 'Effort', 'Used by'], mods.map(moduleRow)));
  if (inv.rnCoreUsage.length) out.push(`react-native APIs used: ${inv.rnCoreUsage.join(', ')}`, '');

  out.push('## Suggested port order', '');
  for (const [i, s] of inv.portOrder.entries())
    out.push(`${i + 1}. ${code(s.route)} (difficulty ${s.difficulty}/5, ${s.lines} lines): ${s.reason}`);
  if (inv.portOrder.length === 0) out.push('_no screens found_');
  out.push('');

  out.push('## Warnings', '');
  if (inv.warnings.length === 0) out.push('None.');
  for (const w of inv.warnings) out.push(`- ${w}`);
  out.push('');
  return out.join('\n');
}
