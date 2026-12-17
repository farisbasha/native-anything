// Finds the project's pre-rename name in tracked files (paths and contents). Used by test/old-name-guard.test.ts
// (CI fails on any hit) and by scripts/readiness.mjs. The pattern is assembled from parts so this file does not
// match itself; src/core/legacy-names.ts builds the old names the same way for its read-only compatibility.
//
//   node scripts/old-name-scan.mjs        list hits (old name, and "parity" in user-facing files), exit 1 if any
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const word = ['nat', 'ive'].join('') + '.?' + ['a', 'ny'].join('');
/** The old name in any spelling (with or without a dash, any case), its old output folder and its CI device prefix. */
export const OLD_NAME = new RegExp(`${word}|\\b${['na', 'out'].join('-')}\\b|\\b${'N'}A CI\\b`, 'i');

/** Files allowed to contain the old name. Keep this empty: compatibility code builds the names from parts. */
export const ALLOW = [];

/** `{ file, line, text }` for every hit in `git ls-files` of `root` (a path hit has line 0). Binary files are skipped. */
export function scanOldName(root) {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
    .split('\0')
    .filter(Boolean);
  const hits = [];
  for (const f of files) {
    if (ALLOW.includes(f)) continue;
    if (OLD_NAME.test(f)) hits.push({ file: f, line: 0, text: '(file name)' });
    const p = path.join(root, f);
    let buf;
    try {
      buf = fs.readFileSync(p);
    } catch {
      continue; // deleted in the working tree
    }
    if (buf.subarray(0, 8000).includes(0)) continue;
    const lines = buf.toString('utf8').split('\n');
    lines.forEach((text, i) => {
      if (OLD_NAME.test(text)) hits.push({ file: f, line: i + 1, text: text.trim().slice(0, 160) });
    });
  }
  return hits;
}

/**
 * The word users found hard ("parity"). User-facing text says prove, proof report, match, works the same.
 * Code may keep it in internal identifiers and read-only compatibility (hidden `rwa parity` alias, old report
 * file name, old schema id), so `src/` and `test/` are not scanned, except the help text and the expected-output
 * snapshots, which users see verbatim.
 */
export const JARGON = /parity/i;
/** The schema id committed reports carry; readers accept it, the reports are kept byte for byte. */
const LEGACY_REPORT_ID = 'rewrite-anything/parity-report@0';

/** Paths where the word may stay: code, release history and byte-preserved evidence reports. */
export function jargonExempt(file) {
  if (file === 'src/cli-help.ts' || file.startsWith('test/expected/')) return false;
  if (file.startsWith('src/') || file.startsWith('test/')) return true;
  if (/^scripts\/.*\.mjs$/.test(file)) return true;
  if (file === 'CHANGELOG.md') return true;
  if (/(^|\/)(proof-report\.v0\.json|report\.json)$/.test(file) || /^site\/public\/reports\/.*\.json$/.test(file)) return true;
  return false;
}

/** `{ file, line, text }` for every user-facing hit of the word (paths and contents). */
export function scanJargon(root) {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
    .split('\0')
    .filter(Boolean);
  const hits = [];
  for (const f of files) {
    if (jargonExempt(f)) continue;
    if (JARGON.test(f)) hits.push({ file: f, line: 0, text: '(file name)' });
    let buf;
    try {
      buf = fs.readFileSync(path.join(root, f));
    } catch {
      continue;
    }
    if (buf.subarray(0, 8000).includes(0)) continue;
    buf
      .toString('utf8')
      .split('\n')
      .forEach((text, i) => {
        if (JARGON.test(text.split(LEGACY_REPORT_ID).join('')))
          hits.push({ file: f, line: i + 1, text: text.trim().slice(0, 160) });
      });
  }
  return hits;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const hits = scanOldName(process.cwd());
  for (const h of hits) console.log(`${h.file}:${h.line}: ${h.text}`);
  console.error(hits.length ? `${hits.length} hit(s) of the pre-rename name` : 'no hits');
  const words = scanJargon(process.cwd());
  for (const h of words) console.log(`${h.file}:${h.line}: ${h.text}`);
  console.error(words.length ? `${words.length} user-facing hit(s) of "parity" (say prove, proof, match)` : 'no jargon');
  process.exit(hits.length || words.length ? 1 : 0);
}
