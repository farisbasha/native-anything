import fs from 'node:fs';
import path from 'node:path';

// The loop description ("how it works") has one source, docs/how-it-works.md. `rwa agents sync` copies it into a
// marked block of each file below, with its links rebased to that file's folder; `--check` (CI) fails when a copy
// differs. The docs site reads the same source (site/scripts/prepare.mjs). Edit the source, never a copy.

export const HOW_SOURCE = 'docs/how-it-works.md';
export const HOW_COPIES = ['README.md', 'docs/agents.md', 'llms.txt'];

const SRC_START = '<!-- rwa:how-it-works:source:start -->';
const SRC_END = '<!-- rwa:how-it-works:source:end -->';
const START = '<!-- rwa:how-it-works:start -->';
const END = '<!-- rwa:how-it-works:end -->';
const NOTE = `<!-- Generated from ${HOW_SOURCE} by \`rwa agents sync\`. Edit that file, not this block. -->`;

/** The text between the source markers of docs/how-it-works.md. */
export function howItWorks(root: string): string {
  const text = fs.readFileSync(path.join(root, HOW_SOURCE), 'utf8');
  const a = text.indexOf(SRC_START);
  const b = text.indexOf(SRC_END);
  if (a < 0 || b < a) throw new Error(`${HOW_SOURCE} has no "${SRC_START}" ... "${SRC_END}" markers`);
  return text.slice(a + SRC_START.length, b).trim();
}

/**
 * Rewrites relative Markdown links written for a file in `fromDir` so they work from `toDir` (both repo-relative,
 * posix). Web links, mail links and in-page anchors are left alone; fenced code is not touched.
 */
export function rebaseLinks(md: string, fromDir: string, toDir: string, absolute?: string): string {
  const parts = md.split(/(^```[^\n]*\n[\s\S]*?^```$)/m);
  return parts
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(/(\]\()([^)\s]+)(\))/g, (all, pre: string, target: string, post: string) => {
            if (/^([a-z]+:|#)/i.test(target)) return all;
            const [file, hash] = target.split('#');
            const repoPath = path.posix.normalize(path.posix.join(fromDir, file));
            const rel = absolute ? `${absolute}/${repoPath}` : path.posix.relative(toDir, repoPath) || '.';
            return `${pre}${rel}${hash ? `#${hash}` : ''}${post}`;
          }),
    )
    .join('');
}

/** Replace the how-it-works block of one file; the markers must be in the file. */
export function fillBlock(text: string, file: string, body: string): string {
  const a = text.indexOf(START);
  const b = text.indexOf(END);
  if (a < 0 || b < a)
    throw new Error(
      `${file} has no "${START}" ... "${END}" markers: put them back where the loop description goes`,
    );
  return `${text.slice(0, a + START.length)}\n${NOTE}\n\n${body}\n\n${text.slice(b)}`;
}

const BLOB = 'https://github.com/farisbasha/rewrite-anything/blob/main';

/** Every copy, as it should be on disk. llms.txt is read outside the repository, so its links are absolute. */
export function docsBlockOutputs(root: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(path.join(root, HOW_SOURCE))) return out;
  const src = howItWorks(root);
  const fromDir = path.posix.dirname(HOW_SOURCE);
  for (const rel of HOW_COPIES) {
    const f = path.join(root, rel);
    if (!fs.existsSync(f)) continue;
    const toDir = path.posix.dirname(rel);
    const body = rebaseLinks(src, fromDir, toDir, rel === 'llms.txt' ? BLOB : undefined);
    out.set(rel, fillBlock(fs.readFileSync(f, 'utf8'), rel, body));
  }
  return out;
}
