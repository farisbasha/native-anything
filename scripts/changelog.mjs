#!/usr/bin/env node
// Changelog fragments: one file per pull request in changes/, assembled into CHANGELOG.md at release.
//   node scripts/changelog.mjs preview                       print what the next release notes would be
//   node scripts/changelog.mjs release <version> [--date d]  write a "## <version>" section, delete the fragments
//   node scripts/changelog.mjs check [--base origin/main]    fail when a pull request has no fragment
// A pull request that needs no entry puts the line `no-changelog: <reason>` in its description
// (the check reads PR_BODY) or touches only tests, docs and CI.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SECTIONS = [
  ['breaking', 'Breaking'],
  ['feature', 'Added'],
  ['fix', 'Fixed'],
  ['change', 'Changed'],
  ['docs', 'Docs'],
  ['internal', 'Internal'],
];

/** Parse `---\ntype: fix\n---\nbody` (frontmatter optional, default type "change"). */
export function parseFragment(name, text) {
  let type = 'change';
  let body = text;
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (m) {
    body = m[2];
    const t = /^type:\s*(\S+)\s*$/m.exec(m[1]);
    if (t) type = t[1];
  }
  body = body.trim();
  if (!SECTIONS.some(([k]) => k === type)) throw new Error(`${name}: unknown type "${type}"`);
  if (!body) throw new Error(`${name}: empty fragment`);
  return { name, type, body };
}

export function readFragments(dir = path.join(root, 'changes')) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')
    .sort()
    .map((f) => parseFragment(f, fs.readFileSync(path.join(dir, f), 'utf8')));
}

export function render(fragments) {
  let out = '';
  for (const [key, title] of SECTIONS) {
    const list = fragments.filter((f) => f.type === key);
    if (!list.length) continue;
    out += `### ${title}\n\n`;
    for (const f of list) {
      const [first, ...rest] = f.body.split('\n');
      out += `- ${first}\n${rest.map((l) => (l ? `  ${l}` : l)).join('\n')}${rest.length ? '\n' : ''}`;
    }
    out += '\n';
  }
  return out;
}

/** Insert a release section above "## Unreleased" content, folding legacy Unreleased text into it. */
export function assemble(changelog, version, date, fragments) {
  const m = /^## Unreleased\s*\n([\s\S]*?)(?=^## |\Z)/m.exec(changelog);
  const legacy = m ? m[1].trim() : '';
  const section = `## ${version} (${date})\n\n${legacy ? `${legacy}\n\n` : ''}${render(fragments)}`.trimEnd() + '\n\n';
  if (m) return changelog.replace(m[0], `## Unreleased\n\n${section}`);
  return changelog.replace(/^# Changelog\s*\n/, `# Changelog\n\n## Unreleased\n\n${section}`);
}

export function needsFragment(files, body = '') {
  if (/^\s*no-changelog:/im.test(body)) return false;
  if (files.some((f) => /^changes\/(?!README\.md$)[^/]+\.md$/i.test(f))) return false;
  return files.some((f) => /^(src|packs|templates|action\.yml|scripts\/)/.test(f) && !/^test\//.test(f));
}

function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'preview') {
    process.stdout.write(render(readFragments()) || '(no fragments)\n');
  } else if (cmd === 'release') {
    const version = rest[0];
    if (!version) throw new Error('usage: changelog.mjs release <version> [--date YYYY-MM-DD]');
    const di = rest.indexOf('--date');
    const date = di >= 0 ? rest[di + 1] : new Date().toISOString().slice(0, 10);
    const frags = readFragments();
    const file = path.join(root, 'CHANGELOG.md');
    fs.writeFileSync(file, assemble(fs.readFileSync(file, 'utf8'), version, date, frags));
    for (const f of frags) fs.unlinkSync(path.join(root, 'changes', f.name));
    console.log(`wrote ${version} with ${frags.length} fragment(s)`);
  } else if (cmd === 'check') {
    const bi = rest.indexOf('--base');
    const base = bi >= 0 ? rest[bi + 1] : 'origin/main';
    const files = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    readFragments(); // every fragment must parse
    if (needsFragment(files, process.env.PR_BODY ?? '')) {
      console.error(
        'This change touches code or packs but adds no changelog fragment.\n' +
          'Add changes/<slug>.md (see changes/README.md), or write "no-changelog: <reason>" in the PR description.',
      );
      process.exit(1);
    }
    console.log('changelog fragment ok');
  } else {
    console.error('usage: changelog.mjs preview | release <version> | check [--base ref]');
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
