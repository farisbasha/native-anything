/* <rewrite-bench-table src="leaderboard.json"> : renders the RewriteBench leaderboard. No dependencies.
   Data may also be passed inline: <rewrite-bench-table><script type="application/json">...</script></rewrite-bench-table>
   Colours follow docs/BRAND.md (green text #0F9D63 on light, #2FD68F on dark). */
(() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const CSS = `
:host{display:block;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink,#14171c);--green:#0F9D63;--line:#dde1e6;--mute:#5b6572;--bg:#fff;--soft:#f5f7f9;--warn:#9a5b00}
@media (prefers-color-scheme:dark){:host{color:var(--ink,#e8ebef);--green:#2FD68F;--line:#2a3038;--mute:#98a2b0;--bg:#0f1216;--soft:#171b21;--warn:#e0a24a}}
a{color:var(--green)}h3{margin:1.6em 0 .2em;font-size:1.1em} .sub{color:var(--mute);margin:0 0 .6em}
table{border-collapse:collapse;width:100%;background:var(--bg)} th,td{padding:.45em .6em;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font-size:.78em;text-transform:uppercase;letter-spacing:.04em;color:var(--mute);white-space:nowrap} td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.score{font-weight:700;color:var(--green)} .tag{display:inline-block;padding:0 .45em;border:1px solid var(--line);border-radius:99px;font-size:.78em;color:var(--mute);margin-right:.3em;white-space:nowrap}
.tag.warn{color:var(--warn);border-color:var(--warn)} .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.85em}
.notes{background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:.6em 1em;color:var(--mute)} .notes li{margin:.2em 0}
.bar{display:inline-block;height:.5em;border-radius:3px;background:var(--green);vertical-align:middle}.barbg{display:inline-block;width:5em;height:.5em;border-radius:3px;background:var(--line);margin-right:.4em;vertical-align:middle}
`;
  const num = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : '-');
  const usage = (u) => {
    const p = [];
    if (u.tokensInput !== undefined || u.tokensOutput !== undefined) p.push(`${((u.tokensInput || 0) + (u.tokensOutput || 0)).toLocaleString('en')} tok`);
    if (u.wallClockSeconds !== undefined) p.push(`${Math.round(u.wallClockSeconds / 60)} min`);
    if (u.costUsd !== undefined) p.push(`$${u.costUsd}`);
    return p.length ? p.join(', ') : 'not reported';
  };
  const bar = (v) => `<span class="barbg"><span class="bar" style="width:${Math.max(0, Math.min(100, v)) * 0.05}em"></span></span>`;
  function render(data) {
    const notes = (data.notes || []).map((n) => `<li>${esc(n)}</li>`).join('');
    const tasks = (data.tasks || [])
      .map((t) => {
        const rows = t.entries
          .map((e) => {
            const who = `<strong>${esc(e.agent.name)}</strong>${e.agent.model ? ` <span class="mono">${esc(e.agent.model)}</span>` : ''}${e.agent.version ? ` <span class="mono">${esc(e.agent.version)}</span>` : ''}${e.agent.note ? `<br><span class="sub">${esc(e.agent.note)}</span>` : ''}`;
            const tags = [
              `<span class="tag">${esc(e.agent.kind)}</span>`,
              `<span class="tag">${esc(e.trust)}</span>`,
              e.status === 'did-not-run' ? '<span class="tag warn">did not run</span>' : '',
              e.budget === 'exceeded' ? '<span class="tag warn">over budget</span>' : e.budget === 'unreported' ? '<span class="tag warn">usage unreported</span>' : '',
              e.stackCheck ? '' : '<span class="tag warn">stack check failed</span>',
              e.holdout.revealed ? '<span class="tag">public seed</span>' : '<span class="tag">secret seed</span>',
            ].join('');
            const link = e.reportHtml ? ` <a href="${esc(e.reportHtml)}">report</a>` : '';
            return `<tr><td class="n">${e.rank}</td><td>${who}<br>${tags}</td><td>${esc(e.harness || (e.agent && e.agent.harness) || 'not reported')}</td><td class="n"><span class="score">${num(e.score.total)}</span></td><td class="n">${bar(e.score.visible)}${num(e.score.visible)}</td><td class="n">${bar(e.score.hidden)}${num(e.score.hidden)}</td><td class="n">${num(e.score.gap)}</td><td>${esc(usage(e.usage))}</td><td class="mono">${esc(e.date.slice(0, 10))}${link}</td></tr>`;
          })
          .join('');
        return `<h3>${esc(t.title)}</h3><p class="sub">${esc(t.source.name)} (${esc(t.source.stack)}, ${esc(t.source.license)}, <span class="mono">${esc(t.source.commit.slice(0, 7))}</span>) to ${esc(t.target)}. Budget ${t.budget.wallClockMinutes} min and ${t.budget.tokens.toLocaleString('en')} tokens.</p><table><thead><tr><th class="n">#</th><th>Entry</th><th>Harness</th><th class="n">Score</th><th class="n">Visible</th><th class="n">Hidden</th><th class="n">Gap</th><th>Usage</th><th>Run</th></tr></thead><tbody>${rows || '<tr><td colspan="9">No entries yet.</td></tr>'}</tbody></table>`;
      })
      .join('');
    return `<style>${CSS}</style><ul class="notes">${notes}</ul>${tasks}<p class="sub">Data ${esc(data.generated)}, built by ${esc(data.tool.name)} ${esc(data.tool.version)}.</p>`;
  }
  class RewriteBenchTable extends HTMLElement {
    async connectedCallback() {
      const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
      try {
        const inline = this.querySelector('script[type="application/json"]');
        let data;
        if (inline) data = JSON.parse(inline.textContent);
        else data = await (await fetch(this.getAttribute('src') || 'leaderboard.json')).json();
        root.innerHTML = render(data);
      } catch (err) {
        root.innerHTML = `<p>Could not load the leaderboard: ${esc(err.message)}</p>`;
      }
    }
  }
  if (!customElements.get('rewrite-bench-table')) customElements.define('rewrite-bench-table', RewriteBenchTable);
})();
