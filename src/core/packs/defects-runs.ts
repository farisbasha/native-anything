/**
 * Every scored section of a DEFECTS.md names the hosted run(s) it was scored from (#651), so anyone can open the run's log
 * and check each row. A scored section is a Markdown section (any heading level) holding a table with a "Result" column and
 * at least one row scored `caught`, `missed` or `error`. It cites a run when the section, one of its subsections that scores
 * no table of its own, or the text of a heading above it (before that heading's first subsection) holds a GitHub Actions run
 * id (10 to 12 digits) or a link to `actions/runs/<id>`. A section scored before this rule from a run nobody can open says so in its own heading or
 * text: "no run cited" (the old rows are kept, never deleted); that marker covers its own section only.
 */

export interface UncitedSection {
  /** The heading of the section that holds the table (`(top)` before the first heading). */
  heading: string;
  /** 1-based line of the heading (0 for the top). */
  line: number;
}

/** The marker an old section carries when no run can be cited for it. */
export const NO_RUN_CITED = 'no run cited';

const RUN_ID = /(?:actions\/runs\/\d+|(?<![\w.#/-])\d{10,12}(?![\w-]|\.\d))/;
const SCORED = /^(caught|missed|error)\b/i;

interface Section {
  heading: string;
  level: number;
  line: number;
  /** Lines from just after the heading to the next heading of any level. */
  own: string[];
}

function splitSections(text: string): Section[] {
  const out: Section[] = [{ heading: '(top)', level: 0, line: 0, own: [] }];
  let fence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    const m = fence ? null : /^(#{1,6})\s+(.*)$/.exec(l);
    if (m) out.push({ heading: m[2].trim(), level: m[1].length, line: i + 1, own: [] });
    else out[out.length - 1].own.push(l);
  });
  return out;
}

function scoredTable(lines: string[]): boolean {
  const rows = lines.filter((l) => l.trim().startsWith('|'));
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((x) => x.trim().replace(/\*\*/g, ''));
  // a table starts at a header row followed by a separator row
  for (let i = 0; i + 1 < rows.length; i++) {
    if (!/^\|?\s*:?-{3,}/.test(rows[i + 1].trim())) continue;
    const ri = cells(rows[i]).findIndex((h) => /^result\b/i.test(h));
    if (ri < 0) continue;
    for (let j = i + 2; j < rows.length && !/^\|?\s*:?-{3,}/.test(rows[j].trim()); j++)
      if (SCORED.test(cells(rows[j])[ri] ?? '')) return true;
  }
  return false;
}

/**
 * The scored sections of a DEFECTS.md that cite no hosted run. `allowUncitedMarker` (the proof check of packs already on main)
 * accepts an old section marked "no run cited"; `rwa pack done` (a new pack) does not: a new table cites its run.
 */
export function uncitedDefectSections(
  text: string,
  o: { allowUncitedMarker?: boolean } = {},
): UncitedSection[] {
  const cites = (s: string) =>
    RUN_ID.test(s) || (!!o.allowUncitedMarker && s.toLowerCase().includes(NO_RUN_CITED));
  const secs = splitSections(text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, '')));
  const out: UncitedSection[] = [];
  secs.forEach((s, i) => {
    if (!scoredTable(s.own)) return;
    // the section with its subsections, except those that score a table of their own (a newer run's section)
    const parts = [s.heading, s.own.join('\n')];
    for (let j = i + 1; j < secs.length && secs[j].level > s.level; j++)
      if (!scoredTable(secs[j].own)) parts.push(secs[j].own.join('\n'));
    // the text of every heading above it (its ancestors' own text): a run id there counts, a "no run cited" there does not
    // (it marks the old table of that section, not a newer one below it)
    const above: string[] = [];
    let level = s.level;
    for (let j = i - 1; j >= 0 && level > 0; j--)
      if (secs[j].level < level) {
        above.push(secs[j].own.join('\n'));
        level = secs[j].level;
      }
    if (!cites(parts.join('\n')) && !RUN_ID.test(above.join('\n')))
      out.push({ heading: s.heading, line: s.line });
  });
  return out;
}

/** The header (lower case) and data rows of the scored tables in some lines, in order. */
function scoredTables(lines: string[]): { header: string[]; rows: string[][] }[] {
  const rows = lines.filter((l) => l.trim().startsWith('|'));
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((x) => x.trim());
  const sep = (l: string) => /^\|?\s*:?-{3,}/.test(l.trim());
  const out: { header: string[]; rows: string[][] }[] = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    if (!sep(rows[i + 1])) continue;
    // a re-run table names its result column "This run" (next to "First run"): it is that run's result
    const header = cells(rows[i]).map((h) => (h.toLowerCase() === 'this run' ? 'result' : h.toLowerCase()));
    const data: string[][] = [];
    for (let j = i + 2; j < rows.length && !sep(rows[j]); j++) data.push(cells(rows[j]));
    const ri = header.findIndex((h) => /^result\b/.test(h));
    if (ri >= 0 && data.some((r) => SCORED.test((r[ri] ?? '').replace(/[`*]/g, ''))))
      out.push({ header, rows: data });
  }
  return out;
}

/**
 * The table a DEFECTS.md is scored by: the NEWEST section (the last in the file; new runs are appended, old rows are kept) that
 * cites a hosted run and whose scored table lists every defect of the first table, so that a section re-scoring two rows does not
 * stand for the whole set. Without such a section, the first table. `heading` is the section's heading (undefined for the
 * first table). `rwa pack done` and the docs site read the same table.
 */
export function newestDefectTable(text: string): { header: string[]; rows: string[][]; heading?: string } {
  const clean = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ''));
  const secs = splitSections(clean);
  const all = secs.flatMap((sec) => scoredTables(sec.own).map((t) => ({ ...t, sec })));
  if (!all.length) return { header: [], rows: [] };
  const idOf = (t: { header: string[]; rows: string[][] }, r: string[]) =>
    (r[Math.max(0, t.header.indexOf('id'))] ?? '').replace(/[`*]/g, '').trim();
  const first = all[0];
  const ids = first.rows.map((r) => idOf(first, r)).filter(Boolean);
  const uncited = new Set(uncitedDefectSections(clean).map((u) => u.line));
  for (let i = all.length - 1; i > 0; i--) {
    const t = all[i];
    if (uncited.has(t.sec.line)) continue;
    const have = new Set(t.rows.map((r) => idOf(t, r)));
    if (ids.every((id) => have.has(id))) return { header: t.header, rows: t.rows, heading: t.sec.heading };
  }
  return { header: first.header, rows: first.rows };
}
