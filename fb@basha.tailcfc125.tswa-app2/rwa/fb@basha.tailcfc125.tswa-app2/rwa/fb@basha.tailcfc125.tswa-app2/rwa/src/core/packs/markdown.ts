/** Small Markdown helpers for the pack checker: no parser, just what the checks need. */

export interface Heading {
  level: number;
  text: string;
  line: number;
}

export interface Link {
  target: string;
  line: number;
}

/** Lines outside fenced code blocks, with inline code removed. Line numbers stay 1-based. */
export function proseLines(md: string): { text: string; line: number }[] {
  const out: { text: string; line: number }[] = [];
  let fence: string | undefined;
  for (const [i, raw] of md.split('\n').entries()) {
    const m = /^\s*(`{3,}|~{3,})/.exec(raw);
    if (m) {
      if (!fence) fence = m[1][0];
      else if (m[1][0] === fence) fence = undefined;
      continue;
    }
    if (fence) continue;
    out.push({ text: raw.replace(/`[^`]*`/g, ''), line: i + 1 });
  }
  return out;
}

export function headings(md: string): Heading[] {
  const out: Heading[] = [];
  for (const { text, line } of proseLines(md)) {
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(text);
    if (m) out.push({ level: m[1].length, text: m[2], line });
  }
  return out;
}

/** Inline links `[x](target)` and images, outside code. Titles after the target are dropped. */
export function links(md: string): Link[] {
  const out: Link[] = [];
  for (const { text, line } of proseLines(md)) {
    for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g))
      out.push({ target: m[1], line });
  }
  return out;
}

export function frontmatter(md: string): string | undefined {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(md);
  return m?.[1];
}

export const isUrl = (t: string): boolean => /^[a-z][a-z0-9+.-]*:/i.test(t);
