import type { RunData, State, WaiverInfo } from './state.js';
import { type Context, waivers } from './state.js';

/** Everything the board shows, gathered once so the Markdown and HTML outputs say the same. */
export interface BoardData {
  state: State;
  phases: {
    id: string;
    title: string;
    gates: { id: string; title: string; ok: boolean }[];
    current: boolean;
  }[];
  units: {
    id: string;
    title?: string;
    state: string;
    attempts: number;
    budget: number;
    last_run: string | null;
    claim: string | null;
    note: string;
    out_of_scope: string[];
  }[];
  waivers: WaiverInfo[];
  problems: string[];
}

export function boardData(ctx: Context, state: State, verify: string[] = []): BoardData {
  const lastRun = new Map<string, RunData>();
  for (const e of ctx.events)
    if (e.type === 'run-recorded') lastRun.set(e.data.unit as string, e.data as unknown as RunData);
  const done = new Set(
    Object.entries(state.gates)
      .filter(([, ok]) => ok)
      .map(([g]) => g),
  );
  for (const e of ctx.events) if (e.type === 'gate-passed') done.add(e.data.gate as string);
  const signed = ctx.events.some((e) => e.type === 'signed-off');
  return {
    state,
    phases: ctx.table.phases.map((p) => ({
      id: p.id,
      title: p.title,
      current: state.phase === p.id,
      gates: p.gates.map((g) => ({
        id: g.id,
        title: g.title,
        ok: p.unit_loop
          ? Object.values(state.units).length > 0 &&
            Object.values(state.units).every((u) => u.state === 'passed' || u.state === 'blocked')
          : p.id === 'signoff'
            ? signed && done.has(g.id)
            : done.has(g.id),
      })),
    })),
    units: (ctx.plan?.units ?? []).map((u) => {
      const s = state.units[u.id];
      return {
        id: u.id,
        title: u.title,
        state: s?.state ?? 'todo',
        attempts: s?.attempts ?? 0,
        budget: ctx.table.attempt_budget,
        last_run: s?.last_run ?? null,
        claim: s?.claim ? `${s.claim.owner} until ${s.claim.expires.slice(0, 16).replace('T', ' ')}` : null,
        note: [s?.reason, s?.stale_because?.join(', ')].filter(Boolean).join('; '),
        out_of_scope: lastRun.get(u.id)?.out_of_scope_changes ?? [],
      };
    }),
    waivers: [...waivers(ctx).values()],
    problems: [...new Set([...state.problems, ...verify])],
  };
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const decided = (w: WaiverInfo) =>
  w.status === 'pending'
    ? 'waiting for a person'
    : w.by_person === false
      ? 'auto, not a person'
      : (w.by ?? '?');

/** `.rewrite-anything/BOARD.md`: phases with their gates, units, waivers, relocks, blocked units, problems. */
export function renderBoardMd(b: BoardData): string {
  const s = b.state;
  const counts: Record<string, number> = {};
  for (const u of b.units) counts[u.state] = (counts[u.state] ?? 0) + 1;
  const out = [
    '# Migration board',
    '',
    `Phase: **${s.phase}**. Units: ${
      Object.entries(counts)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ') || 'none yet'
    }. Waivers: ${s.waivers.approved} approved, ${s.waivers.pending} pending. Approvals: ${s.approvals ?? 'human'}.`,
    '',
    '## Phases',
    '',
    '| Phase | Gates |',
    '|---|---|',
    ...b.phases.map(
      (p) =>
        `| ${p.current ? `**${p.title}** (now)` : p.title} | ${p.gates.map((g) => `${g.ok ? '[x]' : '[ ]'} ${g.id} ${cell(g.title)}`).join('<br>')} |`,
    ),
    '',
    '## Units',
    '',
    '| Unit | State | Attempts | Last run | Claimed by | Note |',
    '|---|---|---|---|---|---|',
    ...b.units.map(
      (u) =>
        `| ${u.id}${u.title ? ` (${cell(u.title)})` : ''} | ${u.state} | ${u.attempts} of ${u.budget} | ${u.last_run ?? ''} | ${u.claim ?? ''} | ${cell(u.note)} |`,
    ),
    '',
  ];
  const blocked = b.units.filter((u) => u.state === 'blocked');
  if (blocked.length)
    out.push('## Blocked (for you to decide)', '', ...blocked.map((u) => `- ${u.id}: ${u.note}`), '');
  out.push(
    '## Waivers',
    '',
    ...(b.waivers.length
      ? b.waivers.map(
          (w) =>
            `- ${w.id} (${w.unit}) ${w.status}, ${decided(w)}: ${w.item}: ${w.summary}. Why: ${w.reason}`,
        )
      : ['None.']),
    '',
  );
  if (s.relocks?.length)
    out.push(
      '## Judge relocks',
      '',
      ...s.relocks.map(
        (r) =>
          `- ${r.at.slice(0, 16).replace('T', ' ')} by ${r.by_person ? r.by : 'auto, not a person'}: ${r.reason} (${r.changes})`,
      ),
      '',
    );
  const oos = b.units.filter((u) => u.out_of_scope.length);
  if (oos.length)
    out.push(
      '## Files changed outside their unit',
      '',
      ...oos.map((u) => `- ${u.id}: ${u.out_of_scope.join(', ')}`),
      '',
    );
  if (b.problems.length) out.push('## Problems', '', ...b.problems.map((p) => `- ${p}`), '');
  out.push(`Journal head: \`${s.journal_head ?? 'none'}\``, '');
  return out.join('\n');
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const TONE: Record<string, string> = {
  passed: 'ok',
  blocked: 'bad',
  failing: 'bad',
  flaky: 'warn',
  stale: 'warn',
  waiting: 'warn',
};

/** `.rewrite-anything/BOARD.html`: the same board as one self-contained page (no scripts, no network requests). */
export function renderBoardHtml(b: BoardData): string {
  const s = b.state;
  const units = b.units
    .map(
      (u) =>
        `<tr><td><b>${esc(u.id)}</b>${u.title ? `<br><small>${esc(u.title)}</small>` : ''}</td><td><span class="pill ${TONE[u.state] ?? ''}">${esc(u.state)}</span></td><td>${u.attempts} of ${u.budget}</td><td>${esc(u.last_run ?? '')}</td><td>${esc(u.claim ?? '')}</td><td>${esc(u.note)}${u.out_of_scope.length ? `<br><small>outside the unit: ${esc(u.out_of_scope.join(', '))}</small>` : ''}</td></tr>`,
    )
    .join('\n');
  const phases = b.phases
    .map(
      (p) =>
        `<li class="${p.current ? 'now' : ''}"><b>${esc(p.title)}</b><ul>${p.gates.map((g) => `<li class="${g.ok ? 'ok' : 'open'}">${g.ok ? '&#10003;' : '&#9675;'} ${esc(g.id)} ${esc(g.title)}</li>`).join('')}</ul></li>`,
    )
    .join('\n');
  const wv = b.waivers.length
    ? `<ul>${b.waivers.map((w) => `<li><b>${esc(w.id)}</b> ${esc(w.unit ?? '')}: ${esc(w.status)}, ${esc(decided(w))}. ${esc(`${w.item}: ${w.summary}`)}<br><small>Why: ${esc(w.reason ?? '')}</small></li>`).join('')}</ul>`
    : '<p>None.</p>';
  const relocks = s.relocks?.length
    ? `<h2>Judge relocks</h2><ul>${s.relocks.map((r) => `<li>${esc(r.at.slice(0, 16).replace('T', ' '))} by ${esc(r.by_person ? (r.by ?? '?') : 'auto, not a person')}: ${esc(r.reason)} <small>(${esc(r.changes)})</small></li>`).join('')}</ul>`
    : '';
  const probs = b.problems.length
    ? `<h2>Problems</h2><ul class="problems">${b.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Migration board</title>
<style>
body{font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;margin:0;color:#111;background:#fafaf8}
main{max-width:1100px;margin:0 auto;padding:32px 24px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 8px;border-top:2px solid #111;padding-top:8px}
.sum{color:#444}.phases{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.phases>li{border:1px solid #ccc;padding:8px;background:#fff}.phases>li.now{border:2px solid #111}
.phases ul{list-style:none;padding:0;margin:6px 0 0;font-size:12px}.phases li.ok{color:#14683a}.phases li.open{color:#777}
table{border-collapse:collapse;width:100%;background:#fff}td,th{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}
th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#555}
.pill{display:inline-block;padding:1px 8px;border-radius:9px;background:#eee;font-size:12px}.pill.ok{background:#d8f0df}.pill.bad{background:#f7d4d4}.pill.warn{background:#f8ecc8}
.problems li{color:#a01818}small{color:#666}
</style></head>
<body><main>
<h1>Migration board</h1>
<p class="sum">Phase <b>${esc(s.phase)}</b> &middot; waivers ${s.waivers.approved} approved, ${s.waivers.pending} pending &middot; approvals ${esc(s.approvals ?? 'human')} &middot; journal <code>${esc((s.journal_head ?? 'none').slice(0, 19))}</code></p>
${probs}
<h2>Phases</h2><ul class="phases">${phases}</ul>
<h2>Units</h2><table><thead><tr><th>Unit</th><th>State</th><th>Attempts</th><th>Last run</th><th>Claimed by</th><th>Note</th></tr></thead><tbody>
${units}
</tbody></table>
<h2>Waivers</h2>${wv}
${relocks}
</main></body></html>
`;
}
