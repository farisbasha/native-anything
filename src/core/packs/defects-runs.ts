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
