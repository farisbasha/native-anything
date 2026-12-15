/**
 * Reads a parity report (v0) for CI: one summary (counts, verdict, worst findings with fix hints),
 * a fail-on decision, and the sticky pull request comment. Pure functions over the report JSON, so
 * the GitHub Action, `rwa ci` and the tests all use the same numbers.
 */

export type FailOn = 'high' | 'medium' | 'any' | 'none';
export const FAIL_ON: FailOn[] = ['high', 'medium', 'any', 'none'];

export const COMMENT_MARKER = 'rewrite-anything-parity';

type Json = Record<string, unknown>;

export interface Issue {
  /** high = a failing item, medium = close or candidate, low = informational (api severity low). */
  severity: 'high' | 'medium' | 'low';
  item: string;
  summary: string;
  hint: string;
}

export interface Summary {
  title: string;
  mode: string;
  direction: string;
  verdict: string;
  total: number;
  pass: number;
  candidate: number;
  close: number;
  fail: number;
  /** Findings by severity (api mode counts the findings inside results; app mode counts items). */
  high: number;
  medium: number;
  low: number;
  noiseFloor: string;
  tool: string;
  generated: string;
  issues: Issue[];
  /** Short text for badges and check titles, for example `5/5 screens pass`. */
  headline: string;
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const sideName = (v: unknown) => String(obj(v).framework ?? '?');

const SEV_RANK = { high: 0, medium: 1, low: 2 } as const;

function appHint(status: string, m: Json, t: Json): { summary: string; hint: string } {
  const ink = num(m.inkMatch, Number.NaN);
  const want = num(t.inkMatch, 98.5);
  const cluster = num(m.largestClusterPx);
  const maxCluster = num(t.maxClusterPx, 150);
  const frames = obj(m.frames);
  const missing = num(frames.missing);
  const parts: string[] = [];
  const hints: string[] = [];
  if (Number.isFinite(ink)) parts.push(`ink ${ink}% (need ${want}%)`);
  if (cluster > maxCluster) {
    parts.push(`solid diff cluster ${cluster} px² (limit ${maxCluster})`);
    hints.push(
      'open the diff image on the board: a block of content is missing, moved or in the wrong colour',
    );
  }
  if (missing > 0) {
    parts.push(`${missing} labelled element(s) missing`);
    hints.push('add the missing element(s) with the same accessibility label as the original');
  }
  const bad = num(frames.matched) - num(frames.withinPt) - num(frames.textBox);
  if (bad > 0) {
    parts.push(`${bad} element frame(s) off by more than ${num(t.framePt, 2)} pt`);
    hints.push('align the frames listed in the report (x, y, height) with the original');
  }
  if (Number.isFinite(ink) && ink < want && hints.length === 0)
    hints.push('compare the two captures on the board and fix the largest visible difference first');
  if (parts.length === 0) parts.push(`status ${status}`);
  return { summary: parts.join('; '), hint: hints.join('; ') || 'see the board for the diff' };
}

export function summarize(report: Json): Summary {
  const s = obj(report.summary);
  const results = arr(report.results).map(obj);
  const mode = String(report.mode ?? 'app');
  const t = obj(obj(report.comparator).thresholds);
  const dir = obj(report.direction);
  const issues: Issue[] = [];
  let high = 0;
  let medium = 0;
  let low = 0;
  for (const r of results) {
    const status = String(r.status);
    const id = String(r.id);
    const m = obj(r.metrics);
    const found = arr(m.findings).map(obj);
    if (mode === 'api') {
      const reasons = arr(r.reasons).map(String);
      found.forEach((f, i) => {
        const sev = (
          ['high', 'medium', 'low'].includes(String(f.severity)) ? f.severity : 'medium'
        ) as Issue['severity'];
        if (sev === 'high') high++;
        else if (sev === 'medium') medium++;
        else low++;
        issues.push({
          severity: sev,
          item: id,
          summary: String(f.summary ?? f.category ?? 'difference'),
          hint: reasons[i] ?? reasons[0] ?? '',
        });
      });
    } else if (status !== 'pass') {
      const sev = status === 'fail' ? 'high' : 'medium';
      if (sev === 'high') high++;
      else medium++;
      const h = appHint(status, m, t);
      issues.push({ severity: sev, item: id, summary: `${status}: ${h.summary}`, hint: h.hint });
    }
  }
  issues.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity]);
  const total = num(s.total, results.length);
  const pass = num(s.pass, results.filter((r) => r.status === 'pass').length);
  const nf = obj(report.noiseFloor);
  const noiseFloor =
    nf.status === 'measured'
      ? mode === 'api'
        ? `measured, ${num(nf.differing)}/${num(nf.total)} differ between two runs of the original`
        : `measured${nf.worstInkMatch !== undefined ? `, worst ink ${nf.worstInkMatch}%` : ''}`
      : 'not measured';
  const unit = mode === 'api' ? 'items' : 'screens';
  return {
    title: String(report.title ?? 'Parity report'),
    mode,
    direction: dir.from ? `${sideName(dir.from)} to ${sideName(dir.to)}` : '',
    verdict: String(s.verdict ?? (pass === total ? 'pass' : 'fail')),
    total,
    pass,
    candidate: num(s.candidate),
    close: num(s.close),
    fail: num(s.fail),
    high,
    medium,
    low,
    noiseFloor,
    tool: `${obj(report.tool).name ?? 'rewrite-anything'} ${obj(report.tool).version ?? ''}`.trim(),
    generated: String(report.generated ?? ''),
    issues,
    headline: `${pass}/${total} ${unit} pass`,
  };
}

/** Does this summary fail the given threshold? `none` never fails. */
export function failsOn(sum: Summary, failOn: FailOn): boolean {
  switch (failOn) {
    case 'none':
      return false;
    case 'high':
      return sum.high > 0;
    case 'medium':
      return sum.high + sum.medium > 0 || sum.fail + sum.close > 0;
    case 'any':
      return sum.high + sum.medium + sum.low > 0 || sum.pass < sum.total;
  }
}

const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export interface CommentOptions {
  /** Distinguishes several reports on one PR (one sticky comment each). */
  tag?: string;
  failOn?: FailOn;
  boardUrl?: string;
  maxFindings?: number;
}

export function commentMarker(tag = 'default'): string {
  return `<!-- ${COMMENT_MARKER}:${tag} -->`;
}

export function renderComment(sum: Summary, o: CommentOptions = {}): string {
  const failOn = o.failOn ?? 'high';
  const failed = failsOn(sum, failOn);
  const icon = sum.verdict === 'pass' ? 'PASS' : 'NOT AT PARITY';
  const lines: string[] = [commentMarker(o.tag)];
  lines.push(`### Parity: ${icon} (${sum.headline})`);
  lines.push('');
  lines.push(`**${esc(sum.title)}**${sum.direction ? `, ${sum.direction}` : ''} (${sum.mode} mode)`);
  lines.push('');
  lines.push('| | |');
  lines.push('|---|---|');
  lines.push(`| Pass | ${sum.pass} of ${sum.total} |`);
  if (sum.close || sum.candidate) lines.push(`| Close / candidate | ${sum.close} / ${sum.candidate} |`);
  lines.push(`| Fail | ${sum.fail} |`);
  lines.push(
    `| ${sum.mode === 'api' ? 'Findings' : 'Issues'} (high / medium / low) | ${sum.high} / ${sum.medium} / ${sum.low} |`,
  );
  lines.push(`| Noise floor | ${esc(sum.noiseFloor)} |`);
  lines.push(`| Check | ${failed ? `**fails** (fail-on ${failOn})` : `passes (fail-on ${failOn})`} |`);
  const max = o.maxFindings ?? 8;
  if (sum.issues.length) {
    lines.push('');
    lines.push(
      `<details open><summary>Worst findings (${Math.min(max, sum.issues.length)} of ${sum.issues.length})</summary>`,
    );
    lines.push('');
    lines.push('| Severity | Item | What differs | Fix hint |');
    lines.push('|---|---|---|---|');
    for (const i of sum.issues.slice(0, max))
      lines.push(`| ${i.severity} | \`${esc(i.item)}\` | ${esc(i.summary)} | ${esc(i.hint)} |`);
    lines.push('');
    lines.push('</details>');
  }
  lines.push('');
  const board = o.boardUrl ? `[HTML board (artifact)](${o.boardUrl}) · ` : '';
  lines.push(
    `<sub>${board}${esc(sum.tool)} · report ${esc(sum.generated)} · the script decides, no model is involved</sub>`,
  );
  return `${lines.join('\n')}\n`;
}
