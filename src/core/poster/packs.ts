import {
  type Facts,
  frameworkLabel,
  type PackPoster,
  PLATFORM_LABEL,
  type ReportFacts,
  type ReportItem,
} from './facts.js';
import {
  canvas,
  checkPath,
  crossPath,
  f1,
  f2,
  lines,
  lockup,
  pill,
  rect,
  type Theme,
  text,
  wrap,
} from './svg.js';

export const REPO_URL = 'github.com/farisbasha/rewrite-anything';

export const statusColour = (t: Theme, s: string): string =>
  s === 'pass' ? t.green : s === 'fail' ? t.red : t.amber;

export function statusPill(t: Theme, x: number, y: number, status: string): { svg: string; width: number } {
  const col = status === 'experimental' ? t.amber : t.greenText;
  return pill(t, x, y, status.toUpperCase(), { fill: 'none', stroke: col, color: col, size: 12 });
}

/** Header shared by every poster: lockup left, optional pill right. Returns svg. */
export function header(t: Theme, w: number, status?: string, id = 'hd'): string {
  const lk = lockup(t, 64, 40, 34, id);
  let right = '';
  if (status) {
    const p = statusPill(t, 0, 0, status);
    right = `<g transform="translate(${f1(w - 64 - p.width)} 43)">${p.svg}</g>`;
  }
  return lk.svg + right;
}

export function footer(t: Theme, w: number, h: number, left: string): string {
  return (
    text(64, h - 36, left, { size: 12, mono: true, fill: t.muted }) +
    text(w - 64, h - 36, REPO_URL, { size: 12, mono: true, fill: t.muted, anchor: 'end' })
  );
}

export function panel(t: Theme, x: number, y: number, w: number, h: number): string {
  return rect(x, y, w, h, 16, `fill="${t.panel}" stroke="${t.border}" stroke-width="1.5"`);
}

const unitWord = (f: ReportFacts): string =>
  f.mode === 'api' ? 'requests identical' : f.mode === 'app' ? 'screens pass' : 'items pass';

/** Segmented bar: pass green, candidate/close amber, fail red. */
export function segments(t: Theme, x: number, y: number, w: number, h: number, f: ReportFacts): string {
  const parts: [number, string][] = [
    [f.pass, t.green],
    [f.candidate + f.close, t.amber],
    [f.fail, t.red],
  ];
  let cx = x;
  let out = rect(x, y, w, h, h / 2, `fill="${t.faint}" opacity="0.35"`);
  const gap = 2;
  const clipId = `seg${Math.round(x)}${Math.round(y)}`;
  out += `<clipPath id="${clipId}">${rect(x, y, w, h, h / 2, '')}</clipPath><g clip-path="url(#${clipId})">`;
  for (const [n, col] of parts) {
    if (!n) continue;
    const pw = Math.max(3, (n / f.total) * w);
    out += rect(cx, y, pw - gap, h, 0, `fill="${col}"`);
    cx += pw;
  }
  return `${out}</g>`;
}

function inkRows(t: Theme, f: ReportFacts, x: number, y: number, w: number, rowH: number): string {
  const lo = 60;
  const hi = 100;
  const trackX = x + 138;
  const trackW = w - 138 - 78;
  const px = (v: number): number => trackX + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * trackW;
  const thr = f.thresholds?.inkMatch ?? 98.5;
  let out = '';
  f.items.forEach((it: ReportItem, i) => {
    const cy = y + i * rowH + rowH / 2;
    const col = statusColour(t, it.status);
    out += it.status === 'pass' ? checkPath(x + 7, cy, 13, col, 2.4) : crossPath(x + 7, cy, 9, col, 2.4);
    out += text(x + 24, cy + 5, it.label, { size: 15, fill: t.ink, weight: 600 });
    out += rect(trackX, cy - 4, trackW, 8, 4, `fill="${t.faint}" opacity="0.35"`);
    if (it.ink !== undefined) {
      out += rect(trackX, cy - 4, Math.max(6, px(it.ink) - trackX), 8, 4, `fill="${col}"`);
      if (it.firstInk !== undefined && it.firstInk < it.ink)
        out += `<circle cx="${f1(px(it.firstInk))}" cy="${f1(cy)}" r="5" fill="${t.panel}" stroke="${t.muted}" stroke-width="2"/>`;
      out += text(x + w, cy + 5, `${f2(it.ink)}%`, { size: 14, mono: true, fill: t.ink, anchor: 'end' });
    }
  });
  const ty = y - 2;
  out += `<path d="M${f1(px(thr))} ${f1(ty)} V${f1(y + f.items.length * rowH)}" stroke="${t.muted}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  out += text(px(thr), ty - 6, `${thr}% to pass`, { size: 11, mono: true, fill: t.muted, anchor: 'middle' });
  return out;
}

/** Right-hand scoreboard panel of a pack poster. */
function scoreboard(
  t: Theme,
  facts: Facts | undefined,
  p: PackPoster,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  let out = panel(t, x, y, w, h);
  const pad = 28;
  const ex = p.spec.example ? `EXAMPLE: ${p.spec.example.toUpperCase()}` : 'PROOF';
  if (!facts) {
    out += text(x + pad, y + 38, ex, { size: 12, mono: true, fill: t.muted, spacing: 1 });
    out += text(x + pad, y + 120, 'No proof yet', { size: 40, weight: 700, fill: t.ink });
    out += lines(
      x + pad,
      y + 160,
      wrap(
        'This pack has no parity report. A pack becomes verified only with one, reproduced in CI.',
        17,
        w - 2 * pad,
      ),
      26,
      { size: 17, fill: t.muted },
    );
    return out;
  }
  if (facts.kind === 'prose') {
    out += text(x + pad, y + 38, 'PROOF README, ONE SAMPLE', {
      size: 12,
      mono: true,
      fill: t.muted,
      spacing: 1,
    });
    facts.rows.forEach((r, i) => {
      const ry = y + 110 + i * 120;
      out += text(x + pad, ry + 40, r.value, { size: 54, weight: 700, fill: r.good ? t.greenText : t.ink });
      out += text(x + pad, ry + 72, r.label, { size: 17, fill: t.muted });
    });
    out += text(x + pad, y + h - 28, 'Structural check, Chrome vs one Android phone', {
      size: 12,
      mono: true,
      fill: t.muted,
    });
    return out;
  }
  out += text(x + pad, y + 38, ex, { size: 12, mono: true, fill: t.muted, spacing: 1 });
  out += text(x + w - pad, y + 38, 'REPORT V0', {
    size: 12,
    mono: true,
    fill: t.muted,
    spacing: 1,
    anchor: 'end',
  });
  const col = facts.pass === facts.total ? t.greenText : facts.pass === 0 ? t.red : t.ink;
  out += text(x + pad, y + 118, String(facts.pass), { size: 84, weight: 700, fill: col });
  const numW = String(facts.pass).length * 48;
  out += text(x + pad + numW + 8, y + 118, `of ${facts.total}`, { size: 30, fill: t.muted, weight: 500 });
  out += text(x + pad, y + 148, unitWord(facts), { size: 17, fill: t.muted });
  if (facts.close)
    out += text(x + w - pad, y + 148, `${facts.close} close`, {
      size: 15,
      mono: true,
      fill: t.amber,
      anchor: 'end',
    });
  const hasInk = facts.items.some((i) => i.ink !== undefined);
  if (hasInk) {
    const rows = facts.items.length;
    const rowH = Math.min(44, (h - 218) / rows);
    out += inkRows(t, facts, x + pad, y + 200, w - 2 * pad, rowH);
    const ly = y + h - 18;
    out += `<circle cx="${x + pad + 5}" cy="${ly - 4}" r="4" fill="${t.panel}" stroke="${t.muted}" stroke-width="2"/>`;
    out += text(x + pad + 16, ly, 'first run', { size: 11, mono: true, fill: t.muted });
    out += rect(x + pad + 100, ly - 9, 18, 7, 3.5, `fill="${t.muted}"`);
    out += text(x + pad + 124, ly, 'final run (ink match)', { size: 11, mono: true, fill: t.muted });
  } else {
    out += segments(t, x + pad, y + 190, w - 2 * pad, 18, facts);
    const parts: [string, number, string][] = [
      ['identical', facts.pass, t.green],
      ['candidate or close', facts.candidate + facts.close, t.amber],
      ['differ', facts.fail, t.red],
    ];
    parts.forEach(([l, n, c], i) => {
      const yy = y + 252 + i * 40;
      out += `<circle cx="${x + pad + 6}" cy="${yy - 5}" r="6" fill="${c}"/>`;
      out += text(x + pad + 24, yy, l, { size: 17, fill: t.ink });
      out += text(x + w - pad, yy, String(n), {
        size: 20,
        mono: true,
        weight: 600,
        fill: t.ink,
        anchor: 'end',
      });
    });
    if (facts.noise?.status === 'measured')
      out += lines(
        x + pad,
        y + h - 44,
        wrap(
          `Noise floor: ${facts.noise.differing} of ${facts.noise.total} requests differ between two runs of the original.`,
          12,
          w - 2 * pad,
          true,
        ),
        18,
        { size: 12, mono: true, fill: t.muted },
      );
  }
  return out;
}

export interface PackPosterOpts {
  theme: Theme;
  w?: number;
  h?: number;
  /** Status shown in the pill (the computed one from `rwa pack check`); defaults to pack.yaml. */
  status?: string;
}

export function packPoster(p: PackPoster, o: PackPosterOpts): string {
  const t = o.theme;
  const w = o.w ?? 1280;
  const h = o.h ?? 640;
  const m = p.manifest;
  const status = o.status ?? m.status;
  const from = p.spec.from?.label ?? frameworkLabel(m.from.framework) ?? m.from.framework;
  const to = p.spec.to?.label ?? frameworkLabel(m.to.framework) ?? m.to.framework;
  const plat = m.to.platform ? (PLATFORM_LABEL[m.to.platform] ?? m.to.platform) : '';
  let body = header(t, w, status, 'pk');
  body += text(64, 150, `${m.mode.toUpperCase()} MODE${plat ? ` · ${plat.toUpperCase()}` : ''}`, {
    size: 14,
    mono: true,
    fill: t.greenText,
    spacing: 1.4,
    weight: 600,
  });
  const fit = (s: string, base: number, max: number): number =>
    Math.min(base, Math.floor(max / (s.length * 0.56)));
  const fs1 = fit(from, 54, 560);
  const fs2 = fit(to, 54, 520);
  body += text(64, 222, from, { size: fs1, weight: 700, fill: t.ink, spacing: -1 });
  body += text(64, 292, '→', { size: 54, weight: 700, fill: t.green });
  body += text(122, 292, to, { size: fs2, weight: 700, fill: t.ink, spacing: -1 });
  const sub = p.spec.subtitle ?? '';
  body += lines(64, 350, wrap(sub, 22, 560).slice(0, 3), 32, { size: 22, fill: t.muted });
  const tested = [...m.from.tested_versions.slice(0, 2), ...m.to.tested_versions.slice(0, 2)].join('  ·  ');
  body += lines(64, h - 128, wrap(`Tested on: ${tested}`, 13, 560, true).slice(0, 3), 20, {
    size: 13,
    mono: true,
    fill: t.muted,
  });
  body += scoreboard(t, p.facts, p, 700, 110, w - 64 - 700, h - 110 - 76);
  const f = p.facts;
  const src = f ? `${f.source}${f.kind === 'report' ? ` · ${f.generated}` : ''}` : 'no proof report yet';
  body += footer(t, w, h, `Numbers read from ${src}`);
  return canvas({
    w,
    h,
    theme: t,
    title: `${p.spec.title}: ${status} pack`,
    desc:
      f?.kind === 'report'
        ? `${from} to ${to}. ${f.pass} of ${f.total} ${unitWord(f)} in ${f.source}.`
        : `${from} to ${to}. ${status} pack.`,
    body,
  });
}
