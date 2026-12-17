import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { before, describe, it } from 'node:test';

import { initAgents, parseAgents } from '../src/agents/init.js';
import { syncAgents } from '../src/agents/sync.js';
import { listPackDirs } from '../src/core/packs/manifest.js';

const repo = path.resolve(import.meta.dirname, '../..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-agents-'));
const read = (d: string, f: string) => fs.readFileSync(path.join(d, f), 'utf8');
const kinds = (r: ReturnType<typeof initAgents>) => [...new Set(r.actions.map((a) => a.kind))];

describe('rwa init', () => {
  it('writes the files of every agent into an empty project', () => {
    const d = tmp();
    const r = initAgents({ dir: d, agents: parseAgents('all') });
    for (const f of [
      'CLAUDE.md',
      '.mcp.json',
      '.claude/skills/rwa-loop/SKILL.md',
      '.cursor/rules/rewrite-anything.mdc',
      '.cursor/rules/rwa-loop.mdc',
      '.cursor/mcp.json',
      'AGENTS.md',
      '.github/copilot-instructions.md',
      '.vscode/mcp.json',
    ])
      assert.ok(fs.existsSync(path.join(d, f)), f);
    assert.deepEqual(kinds(r), ['created']);
    assert.match(r.hints.join('\n'), /codex mcp add rewrite-anything -- npx -y rewrite-anything mcp/);
    assert.deepEqual(JSON.parse(read(d, '.mcp.json')).mcpServers['rewrite-anything'], {
      command: 'npx',
      args: ['-y', 'rewrite-anything', 'mcp'],
    });
    assert.equal(JSON.parse(read(d, '.vscode/mcp.json')).servers['rewrite-anything'].type, 'stdio');
    const mdc = read(d, '.cursor/rules/rewrite-anything.mdc');
    assert.match(mdc, /^---\ndescription: .+\nalwaysApply: false\n---\n/);
    assert.match(read(d, 'AGENTS.md'), /K1 Run `rwa next`/);
  });

  it('is idempotent and never overwrites what the user wrote', () => {
    const d = tmp();
    fs.writeFileSync(path.join(d, 'AGENTS.md'), '# Mine\n\nKeep this.\n');
    fs.writeFileSync(path.join(d, '.mcp.json'), JSON.stringify({ mcpServers: { other: { command: 'x' } } }));
    fs.mkdirSync(path.join(d, '.cursor/rules'), { recursive: true });
    fs.writeFileSync(path.join(d, '.cursor/rules/rewrite-anything.mdc'), 'my own rule\n');
    const first = initAgents({ dir: d, agents: parseAgents('all') });
    assert.match(read(d, 'AGENTS.md'), /^# Mine\n\nKeep this\.\n\n<!-- rewrite-anything:start -->/);
    assert.deepEqual(Object.keys(JSON.parse(read(d, '.mcp.json')).mcpServers).sort(), [
      'other',
      'rewrite-anything',
    ]);
    assert.equal(read(d, '.cursor/rules/rewrite-anything.mdc'), 'my own rule\n');
    assert.ok(first.actions.some((a) => a.file.endsWith('rewrite-anything.mdc') && a.kind === 'skipped'));
    const second = initAgents({ dir: d, agents: parseAgents('all') });
    assert.deepEqual(
      second.actions.filter((a) => a.kind !== 'unchanged').map((a) => a.file),
      ['.cursor/rules/rewrite-anything.mdc'],
    );
    const forced = initAgents({ dir: d, agents: ['cursor'], force: true });
    assert.ok(forced.actions.some((a) => a.file.endsWith('rewrite-anything.mdc') && a.kind === 'updated'));
    assert.match(read(d, '.cursor/rules/rewrite-anything.mdc'), /rewrite-anything:managed/);
  });

  it('refreshes its own block in place and keeps text around it', () => {
    const d = tmp();
    initAgents({ dir: d, agents: ['codex'] });
    const f = path.join(d, 'AGENTS.md');
    fs.writeFileSync(f, `before\n\n${fs.readFileSync(f, 'utf8').replace('The loop', 'OLD TEXT')}\nafter\n`);
    initAgents({ dir: d, agents: ['codex'] });
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(t.startsWith('before\n'));
    assert.ok(t.trimEnd().endsWith('after'));
    assert.equal(t.split('rewrite-anything:start').length, 2, 'one block only');
  });

  it('keeps a different server entry unless --force, skips JSON with comments', () => {
    const d = tmp();
    fs.writeFileSync(
      path.join(d, '.mcp.json'),
      JSON.stringify({ mcpServers: { 'rewrite-anything': { command: 'mine' } } }),
    );
    fs.mkdirSync(path.join(d, '.vscode'));
    fs.writeFileSync(path.join(d, '.vscode/mcp.json'), '{ // comment\n "servers": {} }');
    const r = initAgents({ dir: d, agents: ['claude', 'copilot'] });
    assert.equal(JSON.parse(read(d, '.mcp.json')).mcpServers['rewrite-anything'].command, 'mine');
    assert.ok(r.actions.some((a) => a.file === '.mcp.json' && a.kind === 'skipped'));
    assert.ok(r.actions.some((a) => a.file === '.vscode/mcp.json' && /not valid JSON/.test(a.note ?? '')));
    initAgents({ dir: d, agents: ['claude'], force: true });
    assert.equal(JSON.parse(read(d, '.mcp.json')).mcpServers['rewrite-anything'].command, 'npx');
  });

  it('--cli points the MCP entry at a local build; --dry-run writes nothing', () => {
    const d = tmp();
    const cli = path.join(repo, 'dist/src/cli.js');
    initAgents({ dir: d, agents: ['claude'], cli, dryRun: true });
    assert.deepEqual(fs.readdirSync(d), []);
    initAgents({ dir: d, agents: ['claude'], cli });
    const e = JSON.parse(read(d, '.mcp.json')).mcpServers['rewrite-anything'];
    assert.equal(e.command, 'node');
    assert.equal(e.args[0], cli);
    assert.ok(fs.existsSync(e.args[0]));
  });

  it('copies a pack as a Claude skill (no poster) and for other agents under .rewrite-anything/packs', () => {
    const d = tmp();
    initAgents({ dir: d, agents: ['claude', 'cursor'], packs: ['expo-to-swiftui'] });
    const skill = '.claude/skills/rewrite-anything-expo-to-swiftui';
    assert.match(read(d, `${skill}/SKILL.md`), /^---\nname: rewrite-anything-expo-to-swiftui/);
    assert.ok(fs.existsSync(path.join(d, skill, 'checklists/thresholds.md')));
    assert.ok(!fs.existsSync(path.join(d, skill, 'poster.json')));
    assert.ok(fs.existsSync(path.join(d, '.rewrite-anything/packs/expo-to-swiftui/SKILL.md')));
    assert.throws(() => initAgents({ dir: tmp(), agents: ['claude'], packs: ['nope'] }), /not available/);
  });

  it('rejects unknown agents and missing folders', () => {
    assert.throws(() => parseAgents('claude,vim'), /unknown agent "vim"/);
    assert.deepEqual(parseAgents('Claude, cursor'), ['claude', 'cursor']);
    assert.throws(() => initAgents({ dir: '/nonexistent/zzz', agents: ['codex'] }), /not a folder/);
  });
});

describe('generated agent files in the repo', () => {
  before(() => assert.ok(fs.existsSync(path.join(repo, 'plugins'))));

  it('plugin, marketplace and llms-full.txt are up to date (run `rwa agents sync`)', () => {
    const r = syncAgents(repo, true);
    assert.deepEqual(
      r.stale,
      [],
      'generated files are stale: run `node dist/src/cli.js agents sync` (after `npm run build`), commit the files it writes, push again. `rwa pack ready <id>` shows this and every other open item.',
    );
  });

  it('plugin manifest, marketplace and MCP config agree with package.json', () => {
    const pkg = JSON.parse(read(repo, 'package.json'));
    const plugin = JSON.parse(read(repo, 'plugins/rewrite-anything/.claude-plugin/plugin.json'));
    const market = JSON.parse(read(repo, '.claude-plugin/marketplace.json'));
    assert.equal(plugin.version, pkg.version);
    assert.equal(market.plugins[0].version, pkg.version);
    assert.equal(market.plugins[0].source, './plugins/rewrite-anything');
    assert.deepEqual(
      JSON.parse(read(repo, 'plugins/rewrite-anything/.mcp.json')).mcpServers['rewrite-anything'].args,
      ['-y', 'rewrite-anything', 'mcp'],
    );
  });

  it('every skill has front matter whose name equals its folder, plus a rwa-loop skill and one per pack', () => {
    const skills = path.join(repo, 'plugins/rewrite-anything/skills');
    const dirs = fs.readdirSync(skills);
    assert.ok(dirs.includes('rwa-loop'));
    for (const pack of listPackDirs(repo).map((d) => path.basename(d)))
      assert.ok(dirs.includes(`rewrite-anything-${pack}`), pack);
    for (const d of dirs) {
      const t = read(skills, `${d}/SKILL.md`);
      const m = /^---\nname: (.+)\ndescription: (.{40,})\n---\n/.exec(t);
      assert.ok(m, `${d}: front matter`);
      assert.equal(m[1], d);
    }
    assert.ok(!fs.existsSync(path.join(skills, 'rewrite-anything-react-web-to-expo/examples/shiyi-expo')));
  });

  it('llms-full.txt carries the instructions, the loop and every pack skill', () => {
    const t = read(repo, 'llms-full.txt');
    assert.match(t, /Skill: rwa-loop/);
    for (const pack of listPackDirs(repo).map((d) => path.basename(d)))
      assert.ok(t.includes(`Pack skill: rewrite-anything-${pack}`), pack);
    assert.match(t, /report_summary/);
  });

  it('the agent files hold no text that is not in harness/kernel.md (rwa init --agent all)', () => {
    const d = tmp();
    const r = initAgents({ dir: d, agents: ['claude', 'cursor', 'codex', 'copilot'] });
    const kernel = new Set(
      read(repo, 'harness/kernel.md')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    );
    const md = r.actions.map((a) => a.file).filter((f) => /\.(md|mdc)$/.test(f));
    assert.ok(md.length >= 5, md.join(', '));
    for (const f of md) {
      const body = read(d, f).replace(/^---\n[\s\S]*?\n---\n/, '');
      for (const l of body.split('\n').map((x) => x.trim()))
        if (l && !l.startsWith('<!--'))
          assert.ok(kernel.has(l), `${f}: "${l.slice(0, 60)}" is not in harness/kernel.md`);
    }
  });

  it('--guard denies Claude Code edits to the original, judge.lock and the journal, keeping other settings', () => {
    const d = tmp();
    fs.mkdirSync(path.join(d, '.claude'));
    fs.writeFileSync(
      path.join(d, '.claude/settings.json'),
      JSON.stringify({ model: 'x', permissions: { deny: ['Bash(rm:*)'] } }),
    );
    initAgents({ dir: d, agents: ['claude'], guard: true, original: ['old'] });
    const s = JSON.parse(read(d, '.claude/settings.json'));
    assert.equal(s.model, 'x');
    for (const rule of [
      'Bash(rm:*)',
      'Edit(./old/**)',
      'Write(./old/**)',
      'Edit(./.rewrite-anything/judge.lock)',
    ])
      assert.ok(s.permissions.deny.includes(rule), rule);
    const again = initAgents({ dir: d, agents: ['claude'], guard: true, original: ['old'] });
    assert.ok(again.actions.some((a) => a.file === '.claude/settings.json' && a.kind === 'unchanged'));
  });
});
