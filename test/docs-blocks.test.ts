import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  docsBlockOutputs,
  fillBlock,
  HOW_COPIES,
  howItWorks,
  rebaseLinks,
} from '../src/agents/docs-blocks.js';
import { buildOutputs } from '../src/agents/sync.js';
import type { CatalogEntry } from '../src/core/packs/catalog.js';
import { compareListed, verifiedPackTable } from '../src/core/packs/readme-table.js';

const repo = path.resolve(import.meta.dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-docs-blocks-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('the loop description has one source', () => {
  it('every copy in the repository equals the source, with links rebased', () => {
    const src = howItWorks(repo);
    assert.match(src, /rwa start[\s\S]*rwa next[\s\S]*rwa prove[\s\S]*rwa signoff/);
    for (const rel of HOW_COPIES) {
      const text = fs.readFileSync(path.join(repo, rel), 'utf8');
      assert.ok(
        text.includes('rwa next           # the one step to do now'),
        `${rel} carries the generated block`,
      );
      assert.equal(text, docsBlockOutputs(repo).get(rel), `${rel} is current (run rwa agents sync)`);
    }
  });

  it('the loop text is written by hand in one place only', () => {
    const marker = 'rwa next           # the one step to do now';
    const generated = new Set([
      'README.md',
      'docs/agents.md',
      'llms.txt',
      'llms-full.txt',
      'docs/how-it-works.md',
    ]);
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(repo, dir), { withFileTypes: true })) {
        const rel = path.posix.join(dir, e.name);
        if (['node_modules', 'dist', '.git', 'site', 'examples', 'proofs'].includes(e.name)) continue;
        if (e.isDirectory()) walk(rel);
        else if (/\.(md|txt)$/.test(e.name) && fs.readFileSync(path.join(repo, rel), 'utf8').includes(marker))
          hits.push(rel.replace(/^\.\//, ''));
      }
    };
    walk('.');
    assert.deepEqual(
      hits.filter((h) => !generated.has(h)),
      [],
    );
  });

  it('rebases relative links per copy, leaves web links, anchors and code alone', () => {
    const md =
      'See [k](../harness/kernel.md), [h](harness.md#tiers), [w](https://x.y) and [a](#top).\n\n```sh\n[x](y.md)\n```';
    assert.equal(
      rebaseLinks(md, 'docs', '.'),
      'See [k](harness/kernel.md), [h](docs/harness.md#tiers), [w](https://x.y) and [a](#top).\n\n```sh\n[x](y.md)\n```',
    );
    assert.match(
      rebaseLinks(md, 'docs', 'docs'),
      /\[k\]\(\.\.\/harness\/kernel\.md\), \[h\]\(harness\.md#tiers\)/,
    );
    assert.match(
      rebaseLinks(md, 'docs', '.', 'https://g/blob/main'),
      /\[k\]\(https:\/\/g\/blob\/main\/harness\/kernel\.md\)/,
    );
  });

  it('a copy without markers is an error, not a silent skip', () => {
    assert.throws(
      () => fillBlock('no markers here', 'README.md', 'x'),
      /no "<!-- rwa:how-it-works:start -->"/,
    );
  });

  it('agents sync builds llms-full.txt from the updated llms.txt in the same run', () => {
    const root = path.join(tmp, 'sync');
    fs.cpSync(repo, root, {
      recursive: true,
      filter: (s) => !/\/(node_modules|dist|\.git|site|examples|proofs)(\/|$)/.test(s.slice(repo.length)),
    });
    const how = path.join(root, 'docs/how-it-works.md');
    fs.writeFileSync(
      how,
      fs.readFileSync(how, 'utf8').replace('No model is part of the verdict.', 'CHANGED LINE.'),
    );
    const out = buildOutputs(root);
    assert.match(String(out.get('llms.txt')), /CHANGED LINE\./);
    assert.match(String(out.get('llms-full.txt')), /CHANGED LINE\./);
    assert.match(String(out.get('README.md')), /CHANGED LINE\./);
    assert.doesNotMatch(String(out.get('llms-full.txt')), /<!--/);
  });
});

const entry = (id: string, status: CatalogEntry['status'], o: Partial<CatalogEntry> = {}): CatalogEntry => ({
  id,
  title: id,
  mode: 'api',
  status,
  flags: [],
  maintainers: ['octocat'],
  from: { framework: 'a', tested_versions: ['1'] },
  to: { framework: 'b', tested_versions: ['2'] },
  path: `packs/${id}`,
  reproducedInCi: status !== 'experimental',
  demotions: [],
  applications: [],
  applicationsLine: '',
  platformsLine: '',
  ...o,
});

describe('README verified-pack table (from the ledger)', () => {
  const entries = [
    entry('a-to-b', 'verified', {
      ciRun: 'https://github.com/x/actions/runs/1',
      provenOn: '2026-12-16',
      flags: ['port-changed'],
    }),
    entry('c-to-d', 'experimental'),
    entry('e-to-f', 'stable', { isolation: 'shared-user' }),
    entry('g-to-h', 'verified', { flags: ['archived'] }),
  ];

  it('lists verified and stable packs only, with their notes', () => {
    const t = verifiedPackTable(entries);
    assert.match(
      t,
      /\| \[a-to-b\]\(packs\/a-to-b\) \| api \| verified \| 2026-12-16 \| \[proof run\]\(https:\/\/github\.com\/x\/actions\/runs\/1\) \| the port folder changed after the proof \|/,
    );
    assert.match(t, /\[e-to-f\][^\n]*stable[^\n]*hosted macOS simulator/);
    assert.doesNotMatch(t, /c-to-d|g-to-h/);
  });

  it('an overclaim is found; a pack verified since is only missing', () => {
    const readme = '| [x](packs/c-to-d) |\n| [y](packs/a-to-b) |';
    assert.deepEqual(compareListed(readme, entries), { over: ['c-to-d'], missing: ['e-to-f'] });
  });
});
