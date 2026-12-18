// Illustrations: four invented applications drawn in HTML for the illustrated posters, one per kind of migration
// (a finance console, a banking application on phones, a shop admin, an API console). Every brand, person and number in
// them is made up; nothing here is a capture or a result. The posters that show them label them "Illustration" and pair
// them only with totals from the proof ledger, never with one run's result.
//
// Each screen is drawn at a natural size (w x h CSS px) with its own scoped styles and is scaled into the poster frame.
// Text never overflows its box and nothing leaves the screen, because the poster build's layout probe fails on either.
// Only the brand fonts are used (Instrument Sans with its width axis, DM Mono), so Linux and macOS render the same.

const fmtN = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/** A polyline path through values scaled into a w x h box (top = max). */
function linePath(vals, w, h, { min = Math.min(...vals), max = Math.max(...vals), pad = 0 } = {}) {
  const step = w / (vals.length - 1);
  return vals.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${(pad + (h - 2 * pad) * (1 - (v - min) / (max - min || 1))).toFixed(1)}`).join('');
}
const spark = (vals, w, h, stroke) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${linePath(vals, w, h, { pad: 2 })}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

// ---------------------------------------------------------------- 1. web: Halyard, a treasury and payables console
function web() {
  const C = { bg: '#EEF1F0', panel: '#FFFFFF', ink: '#14212A', mute: '#5F6E78', faint: '#8F9BA3', line: '#DCE2E4', side: '#12212A', sideInk: '#B9C6CD', teal: '#0B7A6B', tealSoft: '#DDEFEA', amber: '#B87900', amberSoft: '#FBEFD3', red: '#B3392A', redSoft: '#F8E1DC', slate: '#E6EAEC' };
  const nav = [
    ['Overview', ''],
    ['Cash position', '', true],
    ['Payables', '128'],
    ['Receivables', '64'],
    ['Forecast', ''],
    ['Bank accounts', '11'],
    ['Approvals', '7'],
    ['Vendors', ''],
    ['Reports', ''],
  ];
  const icon = (i) => {
    const d = [
      'M3 9l6-6 6 6v6H3z',
      'M2 14h14M4 11v3M8 6v8M12 9v5',
      'M3 4h12v10H3zM3 8h12',
      'M3 4h12v10H3zM6 11h6',
      'M2 13l4-5 3 3 6-7',
      'M2 7l7-4 7 4M4 8v5M9 8v5M14 8v5M2 15h14',
      'M3 9l4 4 8-9',
      'M5 6a3 3 0 106 0 3 3 0 10-6 0M2 15c1-3 4-4 7-4s6 1 7 4',
      'M4 2h7l3 3v11H4zM7 9h5M7 12h5',
    ][i];
    return `<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };
  // 13-week forecast: inflows, outflows, closing balance
  const inflow = [4.1, 3.6, 4.4, 3.9, 5.2, 4.0, 3.7, 4.6, 4.8, 3.9, 4.3, 5.0, 4.4];
  const outflow = [3.2, 4.4, 3.1, 4.9, 3.6, 4.7, 3.4, 3.8, 5.6, 3.5, 3.9, 4.1, 3.6];
  let bal = 18.4;
  const balance = inflow.map((v, i) => (bal += v - outflow[i]));
  const CW = 560;
  const CH = 150;
  const bw = 13;
  const colW = CW / 13;
  const maxBar = 6;
  const bars = inflow
    .map((v, i) => {
      const x = i * colW + colW / 2;
      const hi = (v / maxBar) * (CH / 2 - 6);
      const ho = (outflow[i] / maxBar) * (CH / 2 - 6);
      return `<rect x="${(x - bw - 1).toFixed(1)}" y="${(CH / 2 - hi).toFixed(1)}" width="${bw}" height="${hi.toFixed(1)}" rx="2" fill="${C.teal}"/><rect x="${(x + 1).toFixed(1)}" y="${CH / 2}" width="${bw}" height="${ho.toFixed(1)}" rx="2" fill="${i === 8 ? C.red : '#9FB3BC'}"/>`;
    })
    .join('');
  const balLine = linePath(balance, CW - colW, CH - 20, { min: 14, max: 22, pad: 0 });
  const kpis = [
    ['Available cash', '$18,420,315', '+2.1% vs last week', C.teal, [14, 15, 15.5, 15.1, 16.2, 16.8, 17.1, 17.9, 18.4]],
    ['Due in 7 days', '$3,961,040', '212 payments', C.mute, [3.1, 3.4, 2.9, 3.8, 3.5, 4.1, 3.9, 3.6, 3.96]],
    ['Overdue', '$412,880', '9 invoices', C.red, [0.2, 0.25, 0.3, 0.28, 0.35, 0.33, 0.39, 0.4, 0.41]],
    ['Lowest point, 30 days', '$11,074,600', 'Week of 14 Jan', C.amber, [18, 16.5, 15.2, 14.1, 12.9, 12.2, 11.4, 11.07, 11.9]],
  ];
  const accounts = [
    ['Operating', 'Calder Trust Bank', '4471', 8.214, 1],
    ['Payroll', 'Calder Trust Bank', '0932', 2.906, 0.36],
    ['Collections EUR', 'Norrland Sparbank', '7710', 3.442, 0.42],
    ['Reserve', 'Meridian Federal', '2208', 2.75, 0.33],
  ];
  const status = {
    paid: ['Paid', C.teal, C.tealSoft],
    sched: ['Scheduled', '#2F5E8C', '#E0EAF4'],
    appr: ['To approve', C.amber, C.amberSoft],
    held: ['Held', C.red, C.redSoft],
  };
  const rows = [
    ['Oberlin Diesel Supply', 'INV-20814', 'BFG Logistics', '06 Jan', '$248,120.00', 'appr', true],
    ['Kesswick Tyre Co.', 'INV-20809', 'BFG Logistics', '06 Jan', '$61,442.18', 'sched'],
    ['Portmore Terminals', 'PT-118-4402', 'BFG Marine', '07 Jan', '$1,204,900.00', 'appr'],
    ['Lindqvist Customs Brokers', 'LCB-9931', 'BFG Europe', '08 Jan', '$38,075.50', 'held'],
    ['Graniteway Leasing', 'GL-2207-12', 'BFG Logistics', '09 Jan', '$312,000.00', 'sched'],
    ['Vantor Telematics', 'VT-55120', 'BFG Group', '09 Jan', '$17,980.00', 'paid'],
    ['Ashgrove Insurance', 'ASH-Q1-0457', 'BFG Group', '10 Jan', '$486,215.40', 'sched'],
  ];
  const feed = [
    ['IO', '#6B4FA0', 'Ines Okafor', 'approved the payment run for BFG Marine', '09:42'],
    ['TR', '#2F5E8C', 'Tomasz Rehn', 'held Lindqvist Customs Brokers: duplicate of LCB-9928', '09:17'],
    ['PV', '#0B7A6B', 'Priya Vellanki', 'imported 46 statements from Calder Trust Bank', '08:55'],
    ['MD', '#B87900', 'Marco Duarte', 'raised the EUR sweep threshold to 3.0M', 'Yesterday'],
  ];
  const html = `<div class="hy">
<aside class="hy-side">
<div class="hy-brand"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 18 L11 3 L19 18 Z" fill="none" stroke="#7FD1C1" stroke-width="2" stroke-linejoin="round"/><path d="M7 13h8" stroke="#7FD1C1" stroke-width="2"/></svg><b>Halyard</b></div>
<div class="hy-org"><span class="hy-orgdot">BF</span><div><b>Brightwater Freight</b><small>Group, 4 entities</small></div></div>
<nav>${nav.map(([n, c, on], i) => `<div class="hy-nav${on ? ' on' : ''}">${icon(i)}<span>${n}</span>${c ? `<em>${c}</em>` : ''}</div>`).join('')}</nav>
<div class="hy-sync"><i></i><span>Bank feeds synced 2 min ago</span></div>
</aside>
<main class="hy-main">
<header class="hy-top"><div class="hy-search"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="none" stroke="#8F9BA3" stroke-width="1.5"/><path d="M9.5 9.5L13 13" stroke="#8F9BA3" stroke-width="1.5"/></svg><span>Search payments, vendors, invoices</span><kbd>Ctrl K</kbd></div><div class="hy-range"><span>Today</span><span class="on">13 weeks</span><span>Quarter</span></div><div class="hy-me"><span class="hy-bell"></span><span class="hy-av">IO</span></div></header>
<div class="hy-head"><div><h2>Cash position</h2><p>All entities in USD, converted at today's rates</p></div><div class="hy-btns"><span class="hy-b">Export</span><span class="hy-b pri">New payment run</span></div></div>
<div class="hy-kpis">${kpis.map(([l, v, s, c, sp]) => `<div class="hy-kpi"><span class="l">${l}</span><b>${v}</b><span class="s" style="color:${c}">${s}</span><span class="sp">${spark(sp, 64, 22, c)}</span></div>`).join('')}</div>
<div class="hy-grid">
<section class="hy-p hy-chart"><div class="hy-ph"><b>13-week forecast</b><span class="hy-leg"><i style="background:${C.teal}"></i>Inflows<i style="background:#9FB3BC"></i>Outflows<i class="ln"></i>Closing balance</span></div>
<svg width="${CW}" height="${CH + 18}" viewBox="0 0 ${CW} ${CH + 18}" aria-hidden="true">
${[0, 1, 2, 3, 4].map((k) => `<line x1="0" x2="${CW}" y1="${6 + k * ((CH - 12) / 4)}" y2="${6 + k * ((CH - 12) / 4)}" stroke="${C.line}" stroke-dasharray="${k === 2 ? '' : '2 3'}"/>`).join('')}
<rect x="${8 * colW}" y="0" width="${colW}" height="${CH}" fill="${C.redSoft}" opacity=".7"/>
${bars}
<path d="${balLine}" transform="translate(${colW / 2} 10)" fill="none" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/>
${balance.map((v, i) => (i % 2 === 0 ? `<text x="${(i * colW + colW / 2).toFixed(1)}" y="${CH + 14}" font-size="9.5" fill="${C.faint}" text-anchor="middle">W${i + 1}</text>` : '')).join('')}
</svg>
<div class="hy-note"><b>Week 9:</b> Portmore Terminals and the Q1 insurance premium fall in the same week.</div></section>
<section class="hy-p hy-acc"><div class="hy-ph"><b>Bank accounts</b><span class="hy-mut">11 accounts</span></div>
${accounts.map(([n, b, last, v, p]) => `<div class="hy-ar"><div class="hy-an"><b>${n}</b><small>${b}, ending ${last}</small></div><div class="hy-av2"><b>$${fmtN(v, 3)}M</b><span class="hy-bar"><i style="width:${Math.round(p * 100)}%"></i></span></div></div>`).join('')}
</section>
<section class="hy-p hy-tab"><div class="hy-ph"><b>Upcoming payables</b><div class="hy-chips"><span class="on">Due: next 14 days</span><span>Entity: all</span><span>Status: any</span><span>Over $10,000</span></div></div>
<table><thead><tr><th class="ck"></th><th>Vendor</th><th>Invoice</th><th>Entity</th><th>Due</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
${rows.map(([v, inv, e, d, a, s, sel]) => `<tr${sel ? ' class="sel"' : ''}><td class="ck"><i${sel ? ' class="on"' : ''}></i></td><td><b>${v}</b></td><td class="m">${inv}</td><td>${e}</td><td>${d}</td><td class="r m">${a}</td><td><span class="hy-st" style="color:${status[s][1]};background:${status[s][2]}">${status[s][0]}</span></td></tr>`).join('')}
</tbody></table></section>
<section class="hy-p hy-feed"><div class="hy-ph"><b>Activity</b><span class="hy-mut">Today</span></div>
${feed.map(([i, c, n, t, w]) => `<div class="hy-fi"><span class="hy-fa" style="background:${c}">${i}</span><div><p><b>${n}</b> ${t}</p><small>${w}</small></div></div>`).join('')}
</section>
</div>
</main></div>`;
  const css = `
.hy{width:1240px;height:760px;display:flex;background:${C.bg};color:${C.ink};font-family:Ins,sans-serif;font-size:12px;line-height:1.3;font-variant-numeric:tabular-nums}
.hy b{font-weight:600}
.hy-side{width:196px;flex:none;background:${C.side};color:${C.sideInk};padding:16px 12px;display:flex;flex-direction:column}
.hy-brand{display:flex;align-items:center;gap:9px;color:#fff;font-size:17px;letter-spacing:-.01em;padding:0 6px 16px}
.hy-org{display:flex;gap:9px;align-items:center;background:#1B2E38;border-radius:6px;padding:8px;margin-bottom:14px}
.hy-org b{display:block;color:#fff;font-size:12px}.hy-org small{font-size:10.5px;color:#8FA3AD}
.hy-orgdot{width:26px;height:26px;border-radius:5px;background:#2B6F66;color:#fff;font-size:10.5px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none}
.hy-nav{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:5px;margin-bottom:2px;font-size:12.5px}
.hy-nav span{flex:1}
.hy-nav em{font-style:normal;font-size:10.5px;background:#20343F;color:#CFE0E6;border-radius:9px;padding:1px 7px}
.hy-nav.on{background:#0B7A6B;color:#fff}
.hy-sync{margin-top:auto;display:flex;align-items:center;gap:7px;font-size:10.5px;color:#8FA3AD;padding:0 6px}
.hy-sync i{width:7px;height:7px;border-radius:50%;background:#4FC3A8;flex:none}
.hy-main{flex:1;display:flex;flex-direction:column;padding:0 18px 16px;min-width:0}
.hy-top{height:48px;display:flex;align-items:center;gap:14px;border-bottom:1px solid ${C.line};margin:0 -18px;padding:0 18px;background:${C.panel}}
.hy-search{display:flex;align-items:center;gap:8px;width:330px;height:30px;border:1px solid ${C.line};border-radius:6px;padding:0 10px;color:${C.faint}}
.hy-search span{flex:1}
.hy-search kbd{font-family:Dm,monospace;font-size:10px;border:1px solid ${C.line};border-radius:4px;padding:1px 5px;color:${C.mute}}
.hy-range{display:flex;border:1px solid ${C.line};border-radius:6px;overflow:hidden;margin-left:auto}
.hy-range span{padding:6px 11px;color:${C.mute};border-left:1px solid ${C.line}}
.hy-range span:first-child{border-left:0}
.hy-range .on{background:${C.ink};color:#fff}
.hy-me{display:flex;align-items:center;gap:12px}
.hy-bell{width:14px;height:14px;border:1.5px solid ${C.mute};border-radius:7px 7px 3px 3px;display:block;position:relative}
.hy-av{width:28px;height:28px;border-radius:50%;background:#6B4FA0;color:#fff;font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center}
.hy-head{display:flex;justify-content:space-between;align-items:flex-end;padding:14px 0 12px}
.hy-head h2{font-size:21px;font-weight:620;letter-spacing:-.02em}
.hy-head p{color:${C.mute};margin-top:2px}
.hy-btns{display:flex;gap:8px}
.hy-b{border:1px solid ${C.line};background:${C.panel};border-radius:6px;padding:7px 13px;font-weight:560}
.hy-b.pri{background:${C.teal};border-color:${C.teal};color:#fff}
.hy-kpis{display:grid;grid-template-columns:repeat(4,1fr);background:${C.panel};border:1px solid ${C.line};border-radius:8px}
.hy-kpi{padding:10px 14px;border-left:1px solid ${C.line};display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto auto;column-gap:8px}
.hy-kpi:first-child{border-left:0}
.hy-kpi .l{color:${C.mute};grid-column:1/3}
.hy-kpi b{font-size:19px;font-weight:620;letter-spacing:-.02em;margin-top:3px}
.hy-kpi .s{font-size:11px;margin-top:1px}
.hy-kpi .sp{grid-column:2;grid-row:2/4;align-self:end}
.hy-grid{flex:1;display:grid;grid-template-columns:592px 1fr;grid-template-rows:232px 1fr;gap:12px;margin-top:12px;min-height:0}
.hy-p{background:${C.panel};border:1px solid ${C.line};border-radius:8px;padding:11px 14px}
.hy-ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:10px}
.hy-ph b{font-size:13px}
.hy-mut{color:${C.faint};font-size:11px}
.hy-leg{display:flex;align-items:center;gap:6px;color:${C.mute};font-size:11px}
.hy-leg i{width:9px;height:9px;border-radius:2px;display:block;margin-left:8px}
.hy-leg i.ln{height:2px;width:14px;background:${C.ink};border-radius:1px}
.hy-chart svg{display:block}
.hy-note{font-size:11px;color:${C.mute};margin-top:2px}
.hy-note b{font-size:11px;color:${C.red}}
.hy-ar{display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-top:1px solid ${C.line}}
.hy-ar:nth-child(2){border-top:0}
.hy-an b{display:block;font-size:12px}.hy-an small{color:${C.faint};font-size:10.5px}
.hy-av2{text-align:right}
.hy-av2 b{display:block;font-size:12.5px}
.hy-bar{display:block;width:90px;height:4px;background:${C.slate};border-radius:2px;margin-top:4px}
.hy-bar i{display:block;height:4px;background:${C.teal};border-radius:2px}
.hy-chips{display:flex;gap:6px}
.hy-chips span{border:1px solid ${C.line};border-radius:14px;padding:3px 10px;color:${C.mute};font-size:11px}
.hy-chips .on{border-color:${C.ink};color:${C.ink};font-weight:560}
.hy-tab table{width:100%;border-collapse:collapse}
.hy-tab th{text-align:left;font-weight:500;color:${C.faint};font-size:11px;padding:5px 6px;border-bottom:1px solid ${C.line}}
.hy-tab td{padding:6px 5px;border-bottom:1px solid #EDF0F1;white-space:nowrap}
.hy-tab tr:last-child td{border-bottom:0}
.hy-tab tr.sel td{background:#F1F8F6}
.hy-tab .r{text-align:right}
.hy-tab .m{font-family:Dm,monospace;font-size:11px}
.hy-tab .ck{width:20px}
.hy-tab .ck i{display:block;width:11px;height:11px;border:1.5px solid #B9C3C8;border-radius:3px}
.hy-tab .ck i.on{background:${C.teal};border-color:${C.teal}}
.hy-st{display:inline-block;border-radius:4px;padding:2px 7px;font-size:10.5px;font-weight:600}
.hy-fi{display:flex;gap:9px;padding:7px 0;border-top:1px solid ${C.line}}
.hy-fi:nth-child(2){border-top:0}
.hy-fa{width:24px;height:24px;border-radius:50%;color:#fff;font-size:9.5px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none}
.hy-fi p{font-size:11.5px;line-height:1.35}
.hy-fi small{color:${C.faint};font-size:10.5px}
`;
  return { w: 1240, h: 760, html, css };
}

// ---------------------------------------------------------------- 2. mobile: Pennant, a personal banking application
function mobile() {
  const C = { ink: '#17140F', mute: '#716B62', faint: '#A39D93', line: '#ECE8E1', bg: '#FFFFFF', soft: '#F4F2EE', acc: '#E8590C', accSoft: '#FDE8DB', pos: '#1F7A4D' };
  const status = `<div class="pn-sb"><b>9:41</b><span class="pn-sbi"><i></i><i></i><i></i><em></em></span></div>`;
  const tile = (t, bg, fg = '#fff') => `<span class="pn-tile" style="background:${bg};color:${fg}">${t}</span>`;
  const tx = [
    ['Harbour Street Bakery', 'Food and drink', '-$8.40', '#C9792C', 'HB'],
    ['Mara Lindqvist', 'Sent, rent split', '-$640.00', '#4E6AA8', 'ML'],
    ['Salary, Fenwick Labs', 'Income', '+$4,210.55', '#1F7A4D', 'FL'],
    ['Northline Transit', 'Transport', '-$2.90', '#5A5A5A', 'NT'],
    ['Corvo Grocers', 'Groceries', '-$63.18', '#7E8F3A', 'CG'],
  ];
  const home = `<div class="pn-scr">${status}
<div class="pn-hd"><span class="pn-av">AR</span><div><small>Good morning</small><b>Amara</b></div><span class="pn-ic"></span></div>
<div class="pn-card"><svg class="pn-gu" width="300" height="168" viewBox="0 0 300 168" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<ellipse cx="250" cy="20" rx="${40 + i * 14}" ry="${26 + i * 9}" fill="none" stroke="rgba(255,255,255,.07)"/>`).join('')}</svg>
<div class="pn-cl"><span>Everyday</span><span class="pn-chip"></span></div><small>Balance</small><b class="pn-bal">$8,214<span>.06</span></b><div class="pn-cn"><span>4417  ••••  0386</span><span>Debit</span></div></div>
<div class="pn-qa">${['Send', 'Request', 'Top up', 'Split'].map((a, i) => `<div><span class="pn-q${i === 0 ? ' on' : ''}"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${['M4 14L14 4M7 4h7v7', 'M14 4L4 14M11 14H4V7', 'M9 3v12M3 9h12', 'M9 2v14M3 6h12M3 12h12'][i]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><small>${a}</small></div>`).join('')}</div>
<div class="pn-sh"><b>Today</b><span>See all</span></div>
${tx.map(([n, c, a, col, t]) => `<div class="pn-tx">${tile(t, col)}<div class="pn-tn"><b>${n}</b><small>${c}</small></div><b class="pn-ta${a.startsWith('+') ? ' pos' : ''}">${a}</b></div>`).join('')}
<div class="pn-tab">${['Home', 'Cards', 'Insights', 'Profile'].map((t, i) => `<span${i === 0 ? ' class="on"' : ''}><i></i>${t}</span>`).join('')}</div></div>`;

  const cats = [
    ['Rent and bills', 1480, '#17140F'],
    ['Groceries', 412, '#E8590C'],
    ['Food and drink', 268, '#F2A65A'],
    ['Transport', 141, '#4E6AA8'],
    ['Shopping', 226, '#9C8F7D'],
  ];
  const tot = cats.reduce((s, c) => s + c[1], 0);
  let acc = 0;
  const R = 62;
  const circ = 2 * Math.PI * R;
  const ring = cats
    .map(([, v, col]) => {
      const len = (v / tot) * circ;
      const s = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${col}" stroke-width="18" stroke-dasharray="${(len - 3).toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 80 80)"/>`;
      acc += len;
      return s;
    })
    .join('');
  const weeks = [62, 48, 91, 57, 74, 38, 66];
  const insights = `<div class="pn-scr">${status}
<div class="pn-nav"><span class="pn-back"></span><b>Insights</b><span class="pn-ic"></span></div>
<div class="pn-seg"><span>Week</span><span class="on">Month</span><span>Year</span></div>
<div class="pn-mo"><small>Spent in December</small><b>$2,527.40</b><span class="pn-dl">$184 less than November</span></div>
<div class="pn-ring"><svg width="160" height="160" viewBox="0 0 160 160" aria-hidden="true">${ring}</svg><div class="pn-rc"><b>58%</b><small>of income</small></div></div>
${cats.map(([n, v, col]) => `<div class="pn-cat"><i style="background:${col}"></i><span>${n}</span><b>$${fmtN(v)}</b></div>`).join('')}
<div class="pn-sh"><b>Daily average</b><span>$81.53</span></div>
<div class="pn-wk">${weeks.map((h, i) => `<div><span style="height:${h}%"${i === 2 ? ' class="on"' : ''}></span><small>${'MTWTFSS'[i]}</small></div>`).join('')}</div>
</div>`;

  const send = `<div class="pn-scr">${status}
<div class="pn-nav"><span class="pn-back"></span><b>Send money</b><span class="pn-ic"></span></div>
<div class="pn-to"><span class="pn-av" style="background:#4E6AA8">ML</span><div><b>Mara Lindqvist</b><small>Pennant member since 2024</small></div></div>
<div class="pn-amt"><small>Amount</small><b>$240<span>.00</span></b><div class="pn-from">From Everyday, $8,214.06</div></div>
<div class="pn-note">Concert tickets, Friday</div>
<div class="pn-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((k) => `<span>${k}</span>`).join('')}</div>
<div class="pn-cta">Send $240.00</div></div>`;

  const phone = (inner, cls = '') => `<div class="pn-ph ${cls}"><div class="pn-scrw">${inner}</div><span class="pn-isl"></span></div>`;
  const html = `<div class="pn">${phone(insights, 'side l')}${phone(home, 'mid')}${phone(send, 'side r')}</div>`;
  const css = `
.pn{width:1100px;height:760px;position:relative;font-family:Ins,sans-serif;color:${C.ink};font-variant-numeric:tabular-nums}
.pn-ph{position:absolute;width:360px;height:740px;background:#121212;border-radius:58px;padding:11px;box-shadow:0 0 0 2px #2A2A2A inset,0 0 0 1px rgba(255,255,255,.16),0 24px 50px rgba(0,0,0,.28)}
.pn-ph.mid{left:370px;top:0;z-index:2}
.pn-ph.l{left:30px;top:20px;transform:scale(.9);transform-origin:right top}
.pn-ph.r{left:710px;top:20px;transform:scale(.9);transform-origin:left top}
.pn-ph.side .pn-scrw{filter:saturate(.95)}
.pn-scrw{width:338px;height:718px;border-radius:48px;overflow:hidden;background:${C.bg}}
.pn-isl{position:absolute;top:22px;left:50%;margin-left:-52px;width:104px;height:30px;background:#000;border-radius:16px}
.pn-scr{padding:0 20px;height:718px;position:relative;font-size:13px}
.pn-sb{height:54px;display:flex;align-items:center;justify-content:space-between;padding:6px 14px 0}
.pn-sb b{font-size:14px;font-weight:600}
.pn-sbi{display:flex;gap:3px;align-items:flex-end}
.pn-sbi i{width:3px;background:${C.ink};border-radius:1px;display:block}
.pn-sbi i:nth-child(1){height:5px}.pn-sbi i:nth-child(2){height:8px}.pn-sbi i:nth-child(3){height:11px}
.pn-sbi em{width:22px;height:11px;border:1.5px solid ${C.ink};border-radius:3px;margin-left:5px;display:block;background:linear-gradient(90deg,${C.ink} 70%,transparent 70%)}
.pn-hd{display:flex;align-items:center;gap:10px;padding:8px 0 14px}
.pn-hd small,.pn-to small{display:block;color:${C.mute};font-size:11.5px}
.pn-hd b{font-size:16px;font-weight:620}
.pn-av{width:38px;height:38px;border-radius:50%;background:${C.acc};color:#fff;font-weight:600;font-size:13px;display:flex;align-items:center;justify-content:center;flex:none}
.pn-ic{width:34px;height:34px;border-radius:50%;background:${C.soft};margin-left:auto;display:block}
.pn-card{position:relative;height:168px;border-radius:20px;background:#1A1714;color:#fff;padding:16px 18px;overflow:hidden}
.pn-gu{position:absolute;left:0;top:0}
.pn-cl{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#D9D2C7;position:relative}
.pn-chip{width:30px;height:22px;border-radius:5px;background:linear-gradient(135deg,#E9C98B,#B8914D);display:block}
.pn-card small{display:block;margin-top:18px;color:#A79F93;font-size:11.5px;position:relative}
.pn-bal{display:block;font-size:34px;font-weight:600;letter-spacing:-.03em;position:relative;line-height:1.1}
.pn-bal span{font-size:20px;color:#A79F93}
.pn-cn{display:flex;justify-content:space-between;margin-top:14px;font-family:Dm,monospace;font-size:11.5px;color:#D9D2C7;position:relative}
.pn-qa{display:flex;justify-content:space-between;padding:16px 4px 6px}
.pn-qa div{display:flex;flex-direction:column;align-items:center;gap:6px}
.pn-qa small{font-size:11.5px;color:${C.mute}}
.pn-q{width:50px;height:50px;border-radius:16px;background:${C.soft};display:flex;align-items:center;justify-content:center;color:${C.ink}}
.pn-q.on{background:${C.acc};color:#fff}
.pn-sh{display:flex;justify-content:space-between;align-items:center;padding:12px 0 4px}
.pn-sh b{font-size:15px;font-weight:620}
.pn-sh span{color:${C.acc};font-size:12px;font-weight:560}
.pn-tx{display:flex;align-items:center;gap:11px;padding:8px 0;border-bottom:1px solid ${C.line}}
.pn-tile{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:600;flex:none}
.pn-tn{flex:1}
.pn-tn b{display:block;font-size:13px;font-weight:560}
.pn-tn small{color:${C.faint};font-size:11px}
.pn-ta{font-size:13px;font-weight:600}
.pn-ta.pos{color:${C.pos}}
.pn-tab{position:absolute;left:0;right:0;bottom:0;height:74px;border-top:1px solid ${C.line};background:#fff;display:flex;justify-content:space-around;padding-top:10px}
.pn-tab span{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10.5px;color:${C.faint}}
.pn-tab i{width:20px;height:20px;border-radius:6px;border:1.8px solid currentColor;display:block}
.pn-tab .on{color:${C.ink};font-weight:600}
.pn-tab .on i{background:${C.ink}}
.pn-nav{display:flex;align-items:center;justify-content:space-between;padding:6px 0 12px}
.pn-nav b{font-size:16px;font-weight:620}
.pn-back{width:34px;height:34px;border-radius:50%;background:${C.soft};display:block}
.pn-nav .pn-ic{margin-left:0}
.pn-seg{display:flex;background:${C.soft};border-radius:10px;padding:3px}
.pn-seg span{flex:1;text-align:center;padding:6px 0;font-size:12px;color:${C.mute};border-radius:8px}
.pn-seg .on{background:#fff;color:${C.ink};font-weight:600;box-shadow:0 1px 2px rgba(23,20,15,.12)}
.pn-mo{padding:14px 0 0}
.pn-mo small{color:${C.mute};font-size:12px}
.pn-mo b{display:block;font-size:28px;font-weight:620;letter-spacing:-.025em}
.pn-dl{display:inline-block;margin-top:4px;font-size:11.5px;color:${C.pos};background:#E3F1E9;border-radius:6px;padding:2px 7px}
.pn-ring{position:relative;width:160px;height:160px;margin:12px auto 6px}
.pn-rc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.pn-rc b{font-size:24px;font-weight:620;letter-spacing:-.02em}
.pn-rc small{font-size:11px;color:${C.mute}}
.pn-cat{display:flex;align-items:center;gap:9px;padding:6px 0;border-bottom:1px solid ${C.line}}
.pn-cat i{width:10px;height:10px;border-radius:3px;display:block}
.pn-cat span{flex:1}
.pn-cat b{font-weight:600}
.pn-sh span{color:${C.ink}}
.pn-wk{display:flex;justify-content:space-between;height:74px;padding-top:6px}
.pn-wk div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;width:28px;height:68px}
.pn-wk span{display:block;width:20px;border-radius:5px;background:#E9E4DC}
.pn-wk span.on{background:${C.acc}}
.pn-wk small{font-size:10px;color:${C.faint}}
.pn-to{display:flex;align-items:center;gap:11px;background:${C.soft};border-radius:14px;padding:10px 12px;margin-top:4px}
.pn-to b{font-size:14px;font-weight:600}
.pn-amt{text-align:center;padding:26px 0 10px}
.pn-amt small{color:${C.mute};font-size:12px}
.pn-amt b{display:block;font-size:52px;font-weight:600;letter-spacing:-.04em;line-height:1.1}
.pn-amt b span{color:${C.faint}}
.pn-from{font-size:12px;color:${C.mute};margin-top:4px}
.pn-note{margin:6px 30px 12px;border:1px dashed #D8D2C8;border-radius:10px;padding:8px;text-align:center;color:${C.mute};font-size:12px}
.pn-pad{display:grid;grid-template-columns:repeat(3,1fr);row-gap:4px}
.pn-pad span{text-align:center;font-size:24px;font-weight:500;padding:9px 0}
.pn-cta{position:absolute;left:20px;right:20px;bottom:30px;height:52px;border-radius:16px;background:${C.acc};color:#fff;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center}
`;
  return { w: 1100, h: 760, html, css };
}

// ---------------------------------------------------------------- 3. full-stack and CMS: Marrow & Oak, a shop admin
function commerce() {
  const C = { bg: '#F5F6F8', panel: '#FFFFFF', ink: '#1E2126', mute: '#626873', faint: '#9298A2', line: '#E1E4E9', acc: '#6E2F8F', accSoft: '#F1E8F6', green: '#28734B', greenSoft: '#E2F1E8', amber: '#A86B00', amberSoft: '#FBF0D9', blue: '#2C5D9E', blueSoft: '#E3ECF7', red: '#A9382B', redSoft: '#F7E3E0' };
  const st = {
    ful: ['Fulfilled', C.green, C.greenSoft],
    unf: ['Unfulfilled', C.amber, C.amberSoft],
    trn: ['In transit', C.blue, C.blueSoft],
    ret: ['Return requested', C.red, C.redSoft],
  };
  const pay = { paid: ['Paid', C.mute], pend: ['Pending', C.amber], ref: ['Refunded', C.red] };
  const orders = [
    ['#10482', 'Hanne Sørli', 'Oslo, NO', '2 items', '$1,840.00', 'paid', 'unf', true],
    ['#10481', 'Darius Mehta', 'Leeds, GB', '1 item', '$649.00', 'paid', 'trn'],
    ['#10480', 'Clementine Faure', 'Lyon, FR', '3 items', '$2,215.50', 'pend', 'unf'],
    ['#10479', 'Joaquín Arrieta', 'Austin, US', '1 item', '$389.00', 'paid', 'ful'],
    ['#10478', 'Yuki Tanabe', 'Osaka, JP', '4 items', '$3,102.00', 'paid', 'trn'],
    ['#10477', 'Abena Owusu', 'Accra, GH', '1 item', '$1,120.00', 'ref', 'ret'],
    ['#10476', 'Lorcan Healy', 'Cork, IE', '2 items', '$978.00', 'paid', 'ful'],
    ['#10475', 'Sabine Kraus', 'Graz, AT', '1 item', '$412.00', 'paid', 'ful'],
    ['#10474', 'Tomás Villanueva', 'Bilbao, ES', '2 items', '$1,298.00', 'paid', 'ful'],
    ['#10473', 'Ingrid Halvorsen', 'Bergen, NO', '1 item', '$729.00', 'paid', 'trn'],
  ];
  const chair = (wood, bg) =>
    `<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="6" fill="${bg}"/><path d="M18 14c0-2 2-3 4-3h18c3 0 5 2 4 5l-3 18H21z" fill="${wood}"/><path d="M16 34h32v6H16z" fill="${wood}" opacity=".9"/><path d="M19 40l-3 14M45 40l3 14M24 40l-1 10M40 40l1 10" stroke="${wood}" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const variants = [
    ['Natural oak', 'MO-ALC-OAK', '$649.00', 38],
    ['Smoked walnut', 'MO-ALC-WAL', '$729.00', 12],
    ['White ash', 'MO-ALC-ASH', '$649.00', 0],
  ];
  const nav = ['Home', 'Orders', 'Products', 'Collections', 'Customers', 'Journal', 'Discounts', 'Analytics'];
  const html = `<div class="mo">
<aside class="mo-side"><div class="mo-logo"><span>M&amp;O</span><b>Marrow &amp; Oak</b></div>
${nav.map((n, i) => `<div class="mo-nav${i === 2 ? ' on' : ''}"><i></i><span>${n}</span>${i === 1 ? '<em>14</em>' : ''}</div>`).join('')}
<div class="mo-store"><small>Storefront</small><b>marrowandoak.example</b><span><i></i>Online, 3 regions</span></div></aside>
<main class="mo-main">
<header class="mo-top"><span class="mo-crumb">Products <i>/</i> Lounge <i>/</i> <b>Alder lounge chair</b></span><span class="mo-saved">Draft saved 12 s ago</span><span class="mo-b">Preview</span><span class="mo-b pri">Publish changes</span></header>
<div class="mo-body">
<section class="mo-ed">
<div class="mo-f"><label>Title</label><div class="mo-in">Alder lounge chair</div></div>
<div class="mo-f"><label>Description</label><div class="mo-rt"><div class="mo-tb">${['B', 'I', 'U'].map((x) => `<span class="mo-tk"><b>${x}</b></span>`).join('')}<span class="mo-sep"></span><span class="mo-tk">H2</span><span class="mo-tk">List</span><span class="mo-tk">Link</span><span class="mo-tk">Image</span><span class="mo-sep"></span><span class="mo-tk">Source</span></div>
<div class="mo-tx"><p>A low, deep seat for long evenings. The frame is steam-bent from a single board of solid timber and finished by hand with hard wax oil.</p><p><b>Seat height</b> 38 cm. <b>Depth</b> 74 cm. Cushions in boiled wool, removable and washable.</p></div></div></div>
<div class="mo-f"><label>Media</label><div class="mo-media">${chair('#B9844B', '#F1E7DA')}${chair('#5C3B26', '#E9E2DB')}${chair('#D9C6A5', '#EEF0F2')}${chair('#8C5A33', '#E8EEE9')}<span class="mo-add">+ Add</span></div></div>
<div class="mo-f"><label>Variants</label><table class="mo-vt"><thead><tr><th>Finish</th><th>SKU</th><th class="r">Price</th><th class="r">Stock</th></tr></thead><tbody>
${variants.map(([n, s, p, q]) => `<tr><td><b>${n}</b></td><td class="m">${s}</td><td class="r">${p}</td><td class="r${q === 0 ? ' out' : ''}">${q === 0 ? 'Sold out' : q}</td></tr>`).join('')}</tbody></table></div>
<div class="mo-org"><div><label>Status</label><span class="mo-sel"><i></i>Active</span></div><div><label>Collection</label><span class="mo-sel">Lounge, Living room</span></div><div><label>Tags</label><span class="mo-tags"><em>oak</em><em>handmade</em><em>wool</em></span></div></div>
</section>
<section class="mo-orders"><div class="mo-oh"><b>Recent orders</b><div class="mo-tabs"><span class="on">All</span><span>Unfulfilled 6</span><span>Returns 1</span></div></div>
<table class="mo-ot"><thead><tr><th>Order</th><th>Customer</th><th class="r">Total</th><th>Payment</th><th>Fulfilment</th></tr></thead><tbody>
${orders.map(([o, c, city, items, t, p, f, sel]) => `<tr${sel ? ' class="sel"' : ''}><td class="m"><b>${o}</b></td><td><b>${c}</b><small>${city}, ${items}</small></td><td class="r">${t}</td><td><span class="mo-pd" style="color:${pay[p][1]}"><i style="background:${pay[p][1]}"></i>${pay[p][0]}</span></td><td><span class="mo-st" style="color:${st[f][1]};background:${st[f][2]}">${st[f][0]}</span></td></tr>`).join('')}
</tbody></table>
<div class="mo-seo"><small>Search preview</small><b>Alder lounge chair, solid oak | Marrow &amp; Oak</b><span>marrowandoak.example/lounge/alder-lounge-chair</span><p>A low, deep seat for long evenings, steam-bent from solid timber and finished by hand.</p></div>
</section>
</div></main></div>`;
  const css = `
.mo{width:1240px;height:760px;display:flex;background:${C.bg};color:${C.ink};font-family:Ins,sans-serif;font-size:12px;line-height:1.35;font-variant-numeric:tabular-nums}
.mo b{font-weight:600}
.mo-side{width:188px;flex:none;background:#fff;border-right:1px solid ${C.line};padding:16px 10px;display:flex;flex-direction:column}
.mo-logo{display:flex;align-items:center;gap:9px;padding:0 6px 18px;font-size:14px}
.mo-logo span{width:30px;height:30px;border-radius:50%;background:${C.ink};color:#F2E9DC;font-size:9.5px;font-weight:600;display:flex;align-items:center;justify-content:center;font-stretch:80%}
.mo-nav{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:6px;color:${C.mute};font-size:12.5px;margin-bottom:1px}
.mo-nav span{flex:1}
.mo-nav i{width:14px;height:14px;border:1.6px solid currentColor;border-radius:4px;display:block}
.mo-nav em{font-style:normal;font-size:10.5px;background:${C.accSoft};color:${C.acc};border-radius:9px;padding:1px 7px;font-weight:600}
.mo-nav.on{background:${C.accSoft};color:${C.acc};font-weight:600}
.mo-store{margin-top:auto;border:1px solid ${C.line};border-radius:8px;padding:9px 10px}
.mo-store small{display:block;color:${C.faint};font-size:10.5px}
.mo-store b{display:block;font-size:11.5px;margin:1px 0 3px}
.mo-store span{display:flex;align-items:center;gap:6px;font-size:10.5px;color:${C.green}}
.mo-store i{width:6px;height:6px;border-radius:50%;background:${C.green};display:block}
.mo-main{flex:1;display:flex;flex-direction:column;min-width:0}
.mo-top{height:52px;display:flex;align-items:center;gap:10px;padding:0 18px;background:#fff;border-bottom:1px solid ${C.line}}
.mo-crumb{color:${C.mute};font-size:13px;flex:1}
.mo-crumb i{font-style:normal;color:${C.faint};margin:0 4px}
.mo-crumb b{color:${C.ink}}
.mo-saved{color:${C.faint};font-size:11px;margin-right:6px}
.mo-b{border:1px solid ${C.line};border-radius:6px;padding:7px 13px;font-weight:560;background:#fff}
.mo-b.pri{background:${C.acc};border-color:${C.acc};color:#fff}
.mo-body{flex:1;display:grid;grid-template-columns:540px 1fr;gap:14px;padding:14px 18px 16px;min-height:0}
.mo-ed{background:#fff;border:1px solid ${C.line};border-radius:10px;padding:14px 16px}
.mo-f{margin-bottom:12px}
.mo-f label{display:block;font-weight:600;font-size:11.5px;margin-bottom:5px}
.mo-in{border:1px solid #C9CED6;border-radius:6px;padding:8px 10px;font-size:13px;box-shadow:0 0 0 3px ${C.accSoft};border-color:${C.acc}}
.mo-rt{border:1px solid ${C.line};border-radius:6px}
.mo-tb{display:flex;align-items:center;gap:2px;padding:5px 6px;border-bottom:1px solid ${C.line};background:#FAFAFB}
.mo-tk{padding:3px 7px;border-radius:4px;color:${C.mute};font-size:11px}
.mo-tk b{font-weight:700}
.mo-sep{width:1px;height:14px;background:${C.line};margin:0 4px;display:block}
.mo-tx{padding:9px 11px;font-size:12px;line-height:1.5;color:#33373D}
.mo-tx p+p{margin-top:6px}
.mo-media{display:flex;gap:8px;align-items:center}
.mo-media svg{display:block;border-radius:6px}
.mo-add{width:64px;height:64px;border:1.5px dashed #C9CED6;border-radius:6px;color:${C.mute};font-size:11px;display:flex;align-items:center;justify-content:center}
.mo-vt,.mo-ot{width:100%;border-collapse:collapse}
.mo-vt th,.mo-ot th{text-align:left;font-weight:500;color:${C.faint};font-size:11px;padding:5px 6px;border-bottom:1px solid ${C.line}}
.mo-vt td{padding:6px;border-bottom:1px solid #EEF0F3;white-space:nowrap}
.mo-vt tr:last-child td{border-bottom:0}
.mo .r{text-align:right}
.mo .m{font-family:Dm,monospace;font-size:11px}
.mo-vt .out{color:${C.red};font-weight:600}
.mo-org{display:grid;grid-template-columns:1fr 1.3fr 1.3fr;gap:10px;border-top:1px solid ${C.line};padding-top:10px}
.mo-org label{display:block;font-weight:600;font-size:11.5px;margin-bottom:5px}
.mo-sel{display:flex;align-items:center;gap:6px;border:1px solid ${C.line};border-radius:6px;padding:6px 9px}
.mo-sel i{width:7px;height:7px;border-radius:50%;background:${C.green};display:block}
.mo-tags{display:flex;gap:4px}
.mo-tags em{font-style:normal;background:${C.bg};border:1px solid ${C.line};border-radius:10px;padding:3px 8px;font-size:11px}
.mo-orders{background:#fff;border:1px solid ${C.line};border-radius:10px;padding:12px 14px;display:flex;flex-direction:column}
.mo-oh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.mo-oh b{font-size:13.5px}
.mo-tabs{display:flex;gap:4px}
.mo-tabs span{padding:4px 10px;border-radius:6px;color:${C.mute};font-size:11.5px}
.mo-tabs .on{background:${C.ink};color:#fff;font-weight:560}
.mo-ot td{padding:6px;border-bottom:1px solid #EEF0F3;white-space:nowrap;vertical-align:middle}
.mo-ot td small{display:block;color:${C.faint};font-size:10.5px}
.mo-ot tr.sel td{background:#FAF5FC}
.mo-pd{display:inline-flex;align-items:center;gap:5px;font-size:11.5px}
.mo-pd i{width:6px;height:6px;border-radius:50%;display:block}
.mo-st{display:inline-block;border-radius:10px;padding:2px 8px;font-size:10.5px;font-weight:600}
.mo-seo{margin-top:auto;border:1px solid ${C.line};border-radius:8px;padding:9px 12px;background:#FCFCFD}
.mo-seo small{display:block;color:${C.faint};font-size:10.5px;margin-bottom:3px}
.mo-seo b{display:block;color:#2B4CB3;font-size:13px;font-weight:560}
.mo-seo span{display:block;color:${C.green};font-size:11px;margin:1px 0 2px}
.mo-seo p{color:${C.mute};font-size:11.5px}
`;
  return { w: 1240, h: 760, html, css };
}

// ---------------------------------------------------------------- 4. backend and API: Switchyard, an API console
function backend() {
  const C = { bg: '#0C111C', panel: '#121A29', panel2: '#0F1624', line: '#223049', ink: '#DCE4F2', mute: '#7D8BA6', faint: '#56637D', key: '#8DB6FF', str: '#9EDDB0', num: '#F4B66E', pun: '#7D8BA6', get: '#5FD0A0', post: '#F4B66E', put: '#8DB6FF', del: '#F08A7E', ok: '#5FD0A0' };
  const method = (m) => `<span class="sw-m" style="color:${C[m.toLowerCase()]}">${m}</span>`;
  const groups = [
    ['Payments', [['POST', '/v2/payments/intents', true], ['GET', '/v2/payments/{id}'], ['POST', '/v2/payments/{id}/capture'], ['POST', '/v2/refunds']]],
    ['Orders', [['GET', '/v2/orders'], ['PUT', '/v2/orders/{id}'], ['DEL', '/v2/orders/{id}/hold']]],
    ['Accounts', [['GET', '/v2/accounts/{id}/balance'], ['GET', '/v2/accounts/{id}/ledger']]],
  ];
  const k = (s) => `<span style="color:${C.key}">"${s}"</span>`;
  const s = (v) => `<span style="color:${C.str}">"${v}"</span>`;
  const n = (v) => `<span style="color:${C.num}">${v}</span>`;
  const p = (v) => `<span style="color:${C.pun}">${v}</span>`;
  const lines = (arr) => arr.map((l, i) => `<div class="sw-l"><span class="sw-ln">${i + 1}</span><span>${l}</span></div>`).join('');
  const req = lines([
    p('{'),
    `&nbsp;&nbsp;${k('amount')}${p(':')} ${n('48250')}${p(',')}`,
    `&nbsp;&nbsp;${k('currency')}${p(':')} ${s('eur')}${p(',')}`,
    `&nbsp;&nbsp;${k('customer')}${p(':')} ${s('cus_7Hq2LmR4')}${p(',')}`,
    `&nbsp;&nbsp;${k('capture')}${p(':')} ${s('manual')}${p(',')}`,
    `&nbsp;&nbsp;${k('metadata')}${p(': {')} ${k('order')}${p(':')} ${s('10482')} ${p('}')}`,
    p('}'),
  ]);
  const res = lines([
    p('{'),
    `&nbsp;&nbsp;${k('id')}${p(':')} ${s('pi_3Qv81xKd02')}${p(',')}`,
    `&nbsp;&nbsp;${k('status')}${p(':')} ${s('requires_capture')}${p(',')}`,
    `&nbsp;&nbsp;${k('amount')}${p(':')} ${n('48250')}${p(',')}`,
    `&nbsp;&nbsp;${k('risk')}${p(': {')} ${k('score')}${p(':')} ${n('12')}${p(',')} ${k('level')}${p(':')} ${s('normal')} ${p('}')}${p(',')}`,
    `&nbsp;&nbsp;${k('ledger_entry')}${p(':')} ${s('le_00912f7c')}${p(',')}`,
    `&nbsp;&nbsp;${k('created')}${p(':')} ${s('2026-12-04T09:41:07Z')}`,
    p('}'),
  ]);
  const spans = [
    ['gateway', 0, 41, C.key],
    ['auth.verify', 2, 4, C.mute],
    ['payments.create', 7, 31, C.str],
    ['risk.score', 9, 11, C.num],
    ['postgres.insert', 21, 6, C.put],
    ['ledger.append', 28, 8, C.str],
    ['events.publish', 37, 3, C.mute],
  ];
  const log = [
    ['09:41:07.214', 'POST', '/v2/payments/intents', '201', '41 ms', 'eu-west'],
    ['09:41:06.980', 'GET', '/v2/accounts/{id}/balance', '200', '12 ms', 'eu-west'],
    ['09:41:06.512', 'POST', '/v2/payments/{id}/capture', '200', '58 ms', 'eu-central'],
    ['09:41:05.877', 'PUT', '/v2/orders/{id}', '409', '9 ms', 'eu-west'],
    ['09:41:05.301', 'GET', '/v2/orders', '200', '23 ms', 'us-east'],
    ['09:41:04.660', 'POST', '/v2/refunds', '422', '7 ms', 'eu-west'],
  ];
  const SW = 216;
  const map = (() => {
    const N = [
      ['gateway', 60, 34],
      ['payments', 220, 34],
      ['risk', 380, 34],
      ['ledger', 220, 118],
      ['postgres', 380, 118],
      ['events', 60, 118],
    ];
    const E = [
      [0, 1, '1.2k/s'],
      [1, 2, '1.2k/s'],
      [1, 3, '940/s'],
      [3, 4, '940/s'],
      [1, 5, '1.1k/s'],
    ];
    const pos = Object.fromEntries(N.map(([id, x, y]) => [id, [x, y]]));
    const ids = N.map((x) => x[0]);
    const edges = E.map(([a, b, t]) => {
      const [x1, y1] = pos[ids[a]];
      const [x2, y2] = pos[ids[b]];
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.line}" stroke-width="2"/><text x="${(x1 + x2) / 2 + (y1 === y2 ? 0 : 8)}" y="${(y1 + y2) / 2 - (y1 === y2 ? 6 : 0)}" font-size="9.5" fill="${C.mute}" text-anchor="${y1 === y2 ? 'middle' : 'start'}" font-family="Dm">${t}</text>`;
    }).join('');
    const nodes = N.map(([id, x, y], i) => `<g><rect x="${x - 48}" y="${y - 15}" width="96" height="30" rx="7" fill="${C.panel}" stroke="${i === 1 ? C.str : C.line}" stroke-width="${i === 1 ? 1.6 : 1}"/><circle cx="${x - 34}" cy="${y}" r="3.5" fill="${id === 'risk' ? C.num : C.ok}"/><text x="${x - 24}" y="${y + 4}" font-size="11.5" fill="${C.ink}" font-family="Ins">${id}</text></g>`).join('');
    return `<svg width="440" height="152" viewBox="0 0 440 152" aria-hidden="true">${edges}${nodes}</svg>`;
  })();
  const html = `<div class="sw">
<header class="sw-top"><div class="sw-logo"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h10l4 4-4 4H2" fill="none" stroke="${C.str}" stroke-width="2" stroke-linejoin="round"/><path d="M6 2v16" stroke="${C.key}" stroke-width="2"/></svg><b>Switchyard</b></div><span class="sw-env"><i></i>staging-eu</span><span class="sw-ws">Tollgate Payments workspace</span><span class="sw-tk">Ctrl K  Jump to endpoint</span></header>
<div class="sw-body">
<aside class="sw-side"><div class="sw-filt">Filter endpoints</div>
${groups.map(([g, eps]) => `<div class="sw-g"><b>${g}</b>${eps.map(([m, path, on]) => `<div class="sw-ep${on ? ' on' : ''}">${method(m)}<span>${path}</span></div>`).join('')}</div>`).join('')}
</aside>
<section class="sw-main">
<div class="sw-url">${method('POST')}<span class="sw-path"><span style="color:${C.mute}">https://api.tollgate.example</span>/v2/payments/intents</span><span class="sw-send">Send request</span></div>
<div class="sw-cols">
<div class="sw-pane"><div class="sw-tabs"><span class="on">Body</span><span>Headers 6</span><span>Auth</span><span>Params</span></div>
<div class="sw-hdrs"><div><span>Idempotency-Key</span><b>7f3c9e21-ae04-4c18</b></div><div><span>Content-Type</span><b>application/json</b></div></div>
<div class="sw-code">${req}</div></div>
<div class="sw-pane"><div class="sw-tabs"><span class="sw-ok">201 Created</span><span class="sw-meta">41 ms</span><span class="sw-meta">1.3 KB</span><span class="on" style="margin-left:auto">Body</span><span>Headers</span></div>
<div class="sw-code">${res}</div></div>
</div>
<div class="sw-cols sw-low">
<div class="sw-pane"><div class="sw-ph"><b>Trace</b><span>trace 9c1e0a77, 7 spans</span></div>
${spans.map(([nm, st, d, col]) => `<div class="sw-sp"><span class="sw-sn">${nm}</span><span class="sw-tl"><i style="left:${((st / 41) * SW).toFixed(1)}px;width:${Math.max(3, (d / 41) * SW).toFixed(1)}px;background:${col}"></i></span><span class="sw-d">${d} ms</span></div>`).join('')}
</div>
<div class="sw-pane"><div class="sw-ph"><b>Service map</b><span>last 15 min, p95 38 ms</span></div>${map}</div>
</div>
<div class="sw-pane sw-log"><div class="sw-ph"><b>Live requests</b><span>1,214 per second, 0.4% errors</span></div>
<table><tbody>${log.map(([t, m, pth, code, d, r]) => `<tr><td class="t">${t}</td><td>${method(m)}</td><td class="p">${pth}</td><td><span class="sw-c" style="color:${code.startsWith('2') ? C.ok : C.del}">${code}</span></td><td class="d">${d}</td><td class="t">${r}</td></tr>`).join('')}</tbody></table></div>
</section></div></div>`;
  const css = `
.sw{width:1240px;height:760px;display:flex;flex-direction:column;background:${C.bg};color:${C.ink};font-family:Ins,sans-serif;font-size:12px;line-height:1.35}
.sw b{font-weight:600}
.sw-top{height:46px;display:flex;align-items:center;gap:16px;padding:0 16px;border-bottom:1px solid ${C.line};background:${C.panel2}}
.sw-logo{display:flex;align-items:center;gap:8px;font-size:15px}
.sw-env{display:flex;align-items:center;gap:6px;border:1px solid ${C.line};border-radius:5px;padding:3px 9px;font-family:Dm,monospace;font-size:11px;color:${C.num}}
.sw-env i{width:7px;height:7px;border-radius:50%;background:${C.num};display:block}
.sw-ws{color:${C.mute}}
.sw-tk{margin-left:auto;color:${C.faint};font-family:Dm,monospace;font-size:11px;border:1px solid ${C.line};border-radius:5px;padding:4px 10px}
.sw-body{flex:1;display:flex;min-height:0}
.sw-side{width:250px;flex:none;border-right:1px solid ${C.line};padding:12px 10px;background:${C.panel2}}
.sw-filt{border:1px solid ${C.line};border-radius:5px;padding:6px 9px;color:${C.faint};margin-bottom:12px}
.sw-g{margin-bottom:12px}
.sw-g>b{display:block;font-size:11px;color:${C.mute};font-weight:560;padding:0 6px 4px}
.sw-ep{display:flex;align-items:center;gap:8px;padding:5px 6px;border-radius:5px;font-family:Dm,monospace;font-size:11px;color:${C.ink}}
.sw-ep.on{background:#1A2638;box-shadow:inset 2px 0 0 ${C.str}}
.sw-m{font-family:Dm,monospace;font-size:10.5px;width:34px;flex:none;font-weight:400}
.sw-main{flex:1;padding:12px 14px;display:flex;flex-direction:column;gap:12px;min-width:0}
.sw-url{display:flex;align-items:center;gap:10px;border:1px solid ${C.line};border-radius:7px;background:${C.panel};padding:0 6px 0 12px;height:40px}
.sw-path{flex:1;font-family:Dm,monospace;font-size:12.5px}
.sw-send{background:${C.str};color:#0C1A12;font-weight:600;border-radius:5px;padding:7px 14px}
.sw-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.sw-pane{border:1px solid ${C.line};border-radius:8px;background:${C.panel};padding:10px 12px}
.sw-tabs{display:flex;align-items:center;gap:14px;border-bottom:1px solid ${C.line};padding-bottom:8px;margin-bottom:8px;color:${C.mute}}
.sw-tabs .on{color:${C.ink};font-weight:600}
.sw-ok{color:${C.ok};font-weight:600;font-family:Dm,monospace;font-size:11.5px;background:#143326;border-radius:4px;padding:2px 7px}
.sw-meta{font-family:Dm,monospace;font-size:11px}
.sw-hdrs{display:grid;gap:3px;margin-bottom:8px;font-family:Dm,monospace;font-size:11px}
.sw-hdrs div{display:flex;gap:10px}
.sw-hdrs span{color:${C.mute};width:122px;flex:none}
.sw-hdrs b{font-weight:400;color:${C.str}}
.sw-code{font-family:Dm,monospace;font-size:11.5px;line-height:1.75;background:${C.panel2};border-radius:6px;padding:6px 0}
.sw-l{display:flex;white-space:nowrap}
.sw-ln{width:30px;flex:none;text-align:right;padding-right:12px;color:${C.faint}}
.sw-log table{width:100%;border-collapse:collapse;font-family:Dm,monospace;font-size:11px}
.sw-log td{padding:3px 6px;border-top:1px solid ${C.line};white-space:nowrap}
.sw-log tr:first-child td{border-top:0}
.sw-log .t{color:${C.mute}}
.sw-log .p{width:52%}
.sw-log .d{text-align:right;color:${C.ink}}
.sw-c{font-weight:400}
.sw-ph{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.sw-ph span{color:${C.mute};font-family:Dm,monospace;font-size:10.5px}
.sw-sp{display:flex;align-items:center;gap:10px;height:21px}
.sw-sn{width:138px;flex:none;font-family:Dm,monospace;font-size:10.5px;color:${C.ink}}
.sw-tl{position:relative;width:${SW}px;height:9px;flex:none;border-left:1px solid ${C.line}}
.sw-tl i{position:absolute;top:0;height:9px;border-radius:2px;display:block}
.sw-d{font-family:Dm,monospace;font-size:10.5px;color:${C.mute};width:40px;text-align:right}
.sw-pane svg{display:block}
`;
  return { w: 1240, h: 760, html, css };
}

export const SCREENS = { web, mobile, commerce, backend };

/** A screen scaled to `width` px: { html, w, h } (the outer box holds the scaled screen exactly). */
export function screen(id, width) {
  const s = SCREENS[id]();
  const z = width / s.w;
  const h = Math.round(s.h * z);
  return { w: width, h, html: `<style>${s.css}</style><div class="ill-box" style="width:${width}px;height:${h}px;position:relative;overflow:hidden"><div style="width:${s.w}px;height:${s.h}px;transform:scale(${z});transform-origin:0 0;position:absolute;left:0;top:0">${s.html}</div></div>` };
}
