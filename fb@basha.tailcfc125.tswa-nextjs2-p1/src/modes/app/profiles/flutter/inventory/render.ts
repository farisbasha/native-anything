import type { FlutterInventory, FlutterModuleUse, FlutterRoute } from './scan.js';

const esc = (s: string): string => s.replace(/\|/g, '\\|');
const code = (s: string): string => `\`${esc(s)}\``;

function table(head: string[], rows: string[][]): string {
  if (rows.length === 0) return '_none_\n';
  const lines = [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`];
  for (const r of rows) lines.push(`| ${r.join(' | ')} |`);
  return `${lines.join('\n')}\n`;
}

const routeRow = (r: FlutterRoute): string[] => [
  code(r.route),
  r.widget ? code(r.widget) : '-',
  r.file ? code(r.file) : '-',
  r.source,
  r.dynamic.length ? r.dynamic.join(', ') : '-',
  `${r.difficulty}/5`,
  r.needsFixture ? 'yes' : 'no',
];

const moduleRow = (m: FlutterModuleUse): string[] => [
  code(m.package),
  esc(m.expo),
  m.effort,
  m.usedBy.length ? m.usedBy.map(code).join(', ') : 'pubspec.yaml only',
];

const RANK: Record<string, number> = { hard: 0, medium: 1, easy: 2, drop: 3 };

/** Markdown report for `inventory.md` (Flutter): what to port, in which order, and what it will cost. */
export function renderMarkdown(inv: FlutterInventory): string {
  const out: string[] = [];
  const unmapped = inv.modules.filter((m) => m.status === 'unmapped').length;
  const versions = [
    inv.flutterSdk && `Flutter ${inv.flutterSdk}`,
    inv.dartSdk && `Dart ${inv.dartSdk}`,
  ].filter(Boolean);
  out.push(`# Inventory: ${inv.name}`, '');
  out.push(
    `Flutter app, ${inv.routes.length} screens, ${inv.modules.length} dependencies (${unmapped} not in the module table)` +
      `${versions.length ? `, ${versions.join(', ')}` : ''}` +
      `${inv.applicationId ? `, application id ${code(inv.applicationId)}` : ''}.`,
    '',
  );
  out.push('## Routes', '');
  out.push(`Router: ${inv.router}${inv.navigators.length ? ` (${inv.navigators.join(', ')})` : ''}`, '');
  if (inv.stateManagement.length) out.push(`State management: ${inv.stateManagement.join(', ')}`, '');
  out.push(
    table(
      ['Route', 'Widget', 'File', 'Declared by', 'Dynamic', 'Difficulty', 'Needs fixture'],
      inv.routes.map(routeRow),
    ),
  );
  out.push('## Port order (easiest first)', '');
  out.push(
    table(
      ['Route', 'Difficulty', 'Lines', 'Why'],
      inv.portOrder.map((s) => [code(s.route), `${s.difficulty}/5`, String(s.lines), esc(s.reason)]),
    ),
  );
  out.push('## Dependencies', '');
  const mods = [...inv.modules]
    .filter((m) => m.status !== 'sdk')
    .sort((a, b) => RANK[a.effort] - RANK[b.effort] || a.package.localeCompare(b.package));
  out.push(table(['Package', 'Expo / React Native counterpart', 'Effort', 'Used by'], mods.map(moduleRow)));
  if (inv.platformChannels.length) {
    out.push('## Platform channels', '');
    out.push(
      table(
        ['Channel', 'File'],
        inv.platformChannels.map((c) => [code(c.name), code(c.file)]),
      ),
    );
  }
  if (inv.warnings.length) {
    out.push('## Warnings', '');
    for (const w of inv.warnings) out.push(`- ${w}`);
    out.push('');
  }
  return out.join('\n');
}
