import { counts, type Finding } from './findings.js';

const esc = (s: unknown): string =>
  String(s).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string,
  );

// biome-ignore lint/suspicious/noExplicitAny: report JSON is read loosely for display
type J = Record<string, any>;

const CSS = `:root{--ink:#18181f;--muted:#6e7079;--bg:#f7f7f9;--card:#fff;--line:#e4e4ea;--pass:#22a05a;--close:#d69614;--fail:#dc3c3c;--code:#f0f0f4}
@media (prefers-color-scheme:dark){:root{--ink:#ececf1;--muted:#9a9ca6;--bg:#111114;--card:#1b1b20;--line:#2c2c33;--code:#25252c}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink)}
main{max-width:1040px;margin:0 auto;padding:32px 20px 60px}h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:28px 0 10px}.sub{color:var(--muted);margin:0 0 18px}
.pill{display:inline-block;font-weight:700;padding:4px 12px;border-radius:999px;background:var(--line);margin-right:8px}.pill.pass{background:var(--pass);color:#fff}.pill.fail{background:var(--fail);color:#fff}
.tiles{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.tile{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;min-width:120px}.tile b{display:block;font-size:24px}.tile span{color:var(--muted);font-size:12px}
.card{background:var(--card);border:1px solid var(--line);border-left:6px solid var(--muted);border-radius:12px;padding:14px 18px;margin:12px 0}.card.high{border-left-color:var(--fail)}.card.medium{border-left-color:var(--close)}.card.low{border-left-color:var(--muted)}
.chip{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:2px 8px;border-radius:999px;background:var(--line);margin-right:6px}.chip.high{background:var(--fail);color:#fff}.chip.medium{background:var(--close);color:#fff}
.fix{background:var(--code);border-radius:8px;padding:8px 10px;margin:8px 0 0;font-size:13px}.fix b{color:var(--muted);font-weight:600}
code,pre{font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}pre{background:var(--code);padding:8px 10px;border-radius:8px;overflow:auto;margin:6px 0}
table{border-collapse:collapse;width:100%;font-size:13px;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{color:var(--muted);font-weight:600}
td.same{color:var(--muted)}td.diff{background:rgba(220,60,60,.14);font-weight:600}td.door{background:var(--fail);color:#fff;font-weight:700}.s-pass{color:var(--pass)}.s-fail{color:var(--fail)}.s-close,.s-candidate{color:var(--close)}
details{margin:6px 0}summary{cursor:pointer;color:var(--muted)}ul.lim{color:var(--muted);font-size:13px}footer{color:var(--muted);font-size:13px;margin-top:28px}`;

function findingCard(f: Finding): string {
  const ev =
    f.evidence.old !== undefined || f.evidence.new !== undefined
      ? `<details><summary>evidence</summary><pre>${esc(JSON.stringify(f.evidence, null, 2))}</pre></details>`
      : '';
  const reqText = (r: NonNullable<Finding['repro']>) =>
    `${r.method} ${r.path}\n${Object.entries(r.headers ?? {})
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')}${r.body ? `\n\n${r.body}` : ''}`;
  const rp = f.repro
    ? `<details><summary>repro request</summary><pre>${esc(
        f.repro.old
          ? `NEW sent:\n${reqText(f.repro)}\n\nOLD sent:\n${reqText(f.repro.old)}`
          : reqText(f.repro),
      )}</pre></details>`
    : '';
  return `<div class="card ${f.severity}"><span class="chip ${f.severity}">${f.severity}</span><span class="chip">${esc(f.area)}</span><span class="chip">${esc(f.category)}</span> <b>${esc(f.summary)}</b><div class="fix"><b>Fix:</b> ${esc(f.fixHint)}</div>${ev}${rp}<div style="color:var(--muted);font-size:12px;margin-top:4px">id <code>${esc(f.id)}</code></div></div>`;
}

/** One self-contained HTML board for an API proof run. Pure function of the two JSON documents. */
export function renderHtml(report: J, agent: J, findings: Finding[]): string {
  const real = findings
    .filter(counts)
    .sort(
      (a, b) =>
        ['high', 'medium', 'low'].indexOf(a.severity) - ['high', 'medium', 'low'].indexOf(b.severity) ||
        a.id.localeCompare(b.id),
    );
  const other = findings.filter((f) => !counts(f));
  const t = agent.totals as J;
  const nf = report.noiseFloor as J;
  const verdict = report.summary.verdict as string;
  const names = `${esc(agent.old.name)} &rarr; ${esc(agent.new.name)}`;
  const tile = (n: unknown, label: string) =>
    `<div class="tile"><b>${esc(n)}</b><span>${esc(label)}</span></div>`;
  const parts: string[] = [];
  parts.push(
    `<h1>${esc(report.title)}</h1><p class="sub">${names} &middot; ${esc(report.generated)} &middot; schema <code>${esc(report.schema)}</code> &middot; the script decides, no model is involved</p>`,
  );
  parts.push(
    `<span class="pill ${verdict}">${verdict === 'pass' ? 'MATCH' : 'NO MATCH'}</span><span class="pill">${report.summary.pass} of ${report.summary.total} items pass</span>`,
  );
  parts.push(
    `<div class="tiles">${tile(t.requests, 'requests replayed')}${tile(t.findings.high, 'high findings')}${tile(t.findings.medium, 'medium findings')}${tile(t.findings.low, 'low findings')}${tile(nf.status === 'measured' ? `${nf.differing}/${nf.total}` : 'n/a', 'differ between two runs of the original (noise floor)')}${tile(t.waived, 'waived')}</div>`,
  );
  parts.push(
    `<h2>Fix these first (${real.length})</h2>${real.length ? real.map(findingCard).join('') : '<p class="sub">Nothing counts against the match.</p>'}`,
  );
  if (agent.permissionMatrix) {
    const m = agent.permissionMatrix as J;
    const head = `<tr><th>endpoint</th>${m.roles
      .concat(['as-written'])
      .map((r: string) => `<th>${esc(r)}<br><small>old &rarr; new</small></th>`)
      .join('')}</tr>`;
    const doors = new Set(findings.filter((f) => f.category === 'door-opened').map((f) => f.id));
    const rows = m.rows
      .map(
        (r: J) =>
          `<tr><td><code>${esc(r.endpoint)}</code></td>${m.roles
            .concat(['as-written'])
            .map((role: string) => {
              const c = r.cells[role];
              if (!c) return '<td class="same">-</td>';
              const o = c.old?.status ?? '-';
              const n = c.new?.status ?? '-';
              const cls = doors.has(`permission:${r.endpoint}:${role}`)
                ? 'door'
                : c.old?.access === c.new?.access
                  ? 'same'
                  : 'diff';
              return `<td class="${cls}">${o} &rarr; ${n}</td>`;
            })
            .join('')}</tr>`,
      )
      .join('');
    parts.push(`<h2>Did the rewrite open a door?</h2><table>${head}${rows}</table>`);
  }
  if (agent.db) {
    const d = agent.db as J;
    parts.push(
      `<h2>Database state (logical tables)</h2><table><tr><th>table</th><th>${esc(agent.old.name)} raw | live | soft-deleted</th><th>${esc(agent.new.name)} raw | live | soft-deleted</th></tr>${d.tables.map((x: J) => `<tr><td>${esc(x.table)}</td><td>${x.old.raw} | ${x.old.live} | ${x.old.softDeleted}</td><td>${x.new.raw} | ${x.new.live} | ${x.new.softDeleted}</td></tr>`).join('')}</table>`,
    );
    if (d.checks.length)
      parts.push(
        `<table style="margin-top:10px"><tr><th>check</th><th>${esc(agent.old.name)}</th><th>${esc(agent.new.name)}</th></tr>${d.checks.map((x: J) => `<tr><td>${esc(x.name)}${x.description ? ` <small>(${esc(x.description)})</small>` : ''}</td><td class="${x.old === x.new ? 'same' : 'diff'}">${esc(x.old ?? 'failed')}</td><td class="${x.old === x.new ? 'same' : 'diff'}">${esc(x.new ?? 'failed')}</td></tr>`).join('')}</table>`,
      );
  }
  if (agent.sideEffects) {
    const s = agent.sideEffects as J;
    parts.push(
      `<h2>Side effects captured</h2><table><tr><th></th><th>emails</th><th>HTTP calls</th></tr><tr><td>${esc(agent.old.name)}</td><td>${s.old.email}</td><td>${s.old.http}</td></tr><tr><td>${esc(agent.new.name)}</td><td>${s.new.email}</td><td>${s.new.http}</td></tr></table>`,
    );
  }
  if (other.length)
    parts.push(
      `<h2>Not counted (${other.length})</h2><p class="sub">Noise (also differs between two runs of the original), cascades (an earlier request failed to supply a value) and waived findings.</p>${other.map((f) => `<div class="card"><span class="chip">${f.waiver ? `waived: ${esc(f.waiver)}` : f.noise ? 'noise' : 'cascade'}</span> ${esc(f.summary)}</div>`).join('')}`,
    );
  const rows = report.results
    .map((r: J) => {
      const it = report.corpus.items.find((i: J) => i.id === r.id);
      const m = r.metrics;
      return `<tr><td><code>${esc(r.id)}</code></td><td>${esc(it?.locator ?? '')}</td><td>${esc(m.oldStatus ?? '')}</td><td>${esc(m.newStatus ?? '')}</td><td class="s-${r.status}">${r.status}</td></tr>`;
    })
    .join('');
  parts.push(
    `<h2>Every corpus item</h2><details><summary>${report.results.length} items</summary><table><tr><th>id</th><th>request</th><th>old</th><th>new</th><th>result</th></tr>${rows}</table></details>`,
  );
  parts.push(
    `<h2>What this report claims, and what it does not</h2><p class="sub">${esc(report.boundary.unit)}</p><ul class="lim">${report.boundary.covers.map((c: string) => `<li>${esc(c)}</li>`).join('')}</ul><p class="sub">Not covered:</p><ul class="lim">${report.boundary.excludes.map((c: string) => `<li>${esc(c)}</li>`).join('')}</ul>`,
  );
  parts.push(
    `<footer>Noise floor: ${esc(nf.method ?? nf.note ?? '')} ${nf.status === 'measured' ? esc(nf.note) : ''}</footer>`,
  );
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(report.title)}</title><style>${CSS}</style></head><body><main>${parts.join('\n')}</main></body></html>\n`;
}
