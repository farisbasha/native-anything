// The "get started" pages that embed text owned by other files, so it is never typed twice:
//   - the per-agent table comes from docs/agents.md ("Setup per agent")
//   - the contribution paths come from CONTRIBUTING.md (the rwa:contrib:types block)
import fs from 'node:fs';
import path from 'node:path';

const templates = path.resolve(import.meta.dirname, '../templates');

function between(md, start, end, what) {
  const i = md.indexOf(start);
  if (i < 0) throw new Error(`${what}: marker not found: ${start}`);
  const j = md.indexOf(end, i + start.length);
  return md.slice(i + start.length, j < 0 ? md.length : j).trim();
}

export function startPages(root, rewriteLinks, base) {
  const agents = fs.readFileSync(path.join(root, 'docs/agents.md'), 'utf8');
  const table = between(agents, '## Setup per agent', '\n"Server side proven"', 'docs/agents.md');
  const contrib = fs.readFileSync(path.join(root, 'CONTRIBUTING.md'), 'utf8');
  const paths = between(contrib, '<!-- rwa:contrib:types:start -->', '<!-- rwa:contrib:types:end -->', 'CONTRIBUTING.md');
  const fill = (name, repl) => {
    let t = fs.readFileSync(path.join(templates, name), 'utf8');
    for (const [k, v] of Object.entries(repl)) t = t.replace(`@@${k}@@`, () => v);
    t = t.replaceAll('@BASE@', base);
    if (/@@[A-Z_]+@@/.test(t)) throw new Error(`${name}: unfilled placeholder`);
    return t;
  };
  return {
    'start/agent.md': fill('start-agent.md', { AGENTS_TABLE: rewriteLinks(table, 'docs/agents.md') }),
    'start/contribute.md': fill('start-contribute.md', { CONTRIB_TABLE: rewriteLinks(paths, 'CONTRIBUTING.md') }),
  };
}
