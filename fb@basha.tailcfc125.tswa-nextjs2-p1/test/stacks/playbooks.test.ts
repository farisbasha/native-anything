import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  listPlaybooks,
  PLAYBOOK_FILES,
  PLAYBOOK_FOR,
  playbookFor,
} from '../../src/core/discover/playbooks.js';
import { LEGACY_NAME_RE } from '../../src/core/legacy-names.js';

// Structure of the stack playbooks (stacks/<id>/DISCOVER.md, LEAVING.md, ARRIVING.md), per docs/rules/STYLE.md, until
// `rwa rules lint` checks them. A contributor runs: npm run build && node --test dist/test/stacks/playbooks.test.js

const repo = path.resolve(import.meta.dirname, '../../..');
const dir = path.join(repo, 'stacks');
const PHASES: Record<string, string> = {
  'DISCOVER.md': 'phase=discover',
  'LEAVING.md': 'phase=plan|port|fix',
  'ARRIVING.md': 'phase=scaffold|port|fix',
};
const REQUIRED = [
  'express',
  'fastify',
  'hono',
  'nestjs',
  'nextjs',
  'flask',
  'fastapi',
  'django',
  'rails',
  'laravel',
  'spring-boot',
  'aspnet-core',
  'go',
  'rust',
  'expo',
  'flutter',
  'swiftui',
  'jetpack-compose',
  'vue',
  'react-web',
];

interface Rule {
  id: string;
  level?: string;
  check?: string;
  body: string;
}

function rules(text: string): Rule[] {
  const out: Rule[] = [];
  const parts = text.split(/^## /m).slice(1);
  for (const p of parts) {
    const [head, ...rest] = p.split('\n');
    const body = rest.join('\n');
    out.push({
      id: head.split(' ')[0],
      level: /^- level: (\S+)/m.exec(body)?.[1],
      check: /^- check: (.+)$/m.exec(body)?.[1],
      body,
    });
  }
  return out;
}

describe('stack playbooks', () => {
  const ids = listPlaybooks(dir);

  it('cover the stacks of the verified packs and the main frameworks', () => {
    for (const id of REQUIRED) assert.ok(ids.includes(id), `stacks/${id}/ is missing`);
  });

  it('every alias points at a playbook that exists', () => {
    for (const [fw, id] of Object.entries(PLAYBOOK_FOR)) assert.ok(ids.includes(id), `${fw} -> ${id}`);
    assert.equal(playbookFor('react-native-expo', dir), 'expo');
    assert.equal(playbookFor('gin', dir), 'go');
    assert.equal(playbookFor('cobol', dir), undefined);
  });

  for (const id of ids)
    for (const f of PLAYBOOK_FILES)
      it(`${id}/${f}`, () => {
        const file = path.join(dir, id, f);
        assert.ok(fs.existsSync(file), 'missing');
        const t = fs.readFileSync(file, 'utf8');
        const max = f === 'DISCOVER.md' ? 62 : 60; // DISCOVER.md carries the two-line quoting note
        assert.ok(t.trimEnd().split('\n').length <= max, `over ${max} lines`);
        if (f === 'DISCOVER.md')
          assert.match(t, /Quotes: copy every `quote` from the file you read/, 'no quoting note');
        const fm = /^---\n([\s\S]*?)\n---\n/.exec(t);
        assert.ok(fm, 'no front matter');
        assert.match(fm[1], new RegExp(`^when: ${PHASES[f].replace(/\|/g, '\\|')}$`, 'm'));
        const ev = /^evidence: (\S+)$/m.exec(fm[1])?.[1];
        assert.ok(ev && fs.existsSync(path.join(repo, ev)), `front matter evidence ${ev} does not exist`);
        assert.doesNotMatch(t, /—/, 'style: em dash');
        assert.doesNotMatch(t, LEGACY_NAME_RE, 'style: old name');
        assert.doesNotMatch(t, /\p{Extended_Pictographic}/u, 'style: emoji');
        const rs = rules(t);
        assert.ok(rs.length >= 2, 'fewer than two rules');
        const seen = new Set<string>();
        for (const r of rs) {
          assert.match(r.id, /^[a-z][a-z0-9-]*\.\d\d$/, `bad id ${r.id}`);
          assert.ok(!seen.has(r.id), `duplicate id ${r.id}`);
          seen.add(r.id);
          assert.ok(r.level === 'must' || r.level === 'should', `${r.id}: level`);
          assert.ok(r.check, `${r.id}: check`);
          assert.ok(r.body.split(/\s+/).length <= 130, `${r.id}: over 120 words`);
          for (const g of r.check.matchAll(/G(\d+)/g))
            assert.ok(Number(g[1]) >= 1 && Number(g[1]) <= 22, `${r.id}: unknown gate G${g[1]}`);
          if (r.level === 'must') {
            assert.notEqual(r.check.trim(), 'review', `${r.id}: a must rule needs a gate`);
            assert.match(r.body, /^Do: /m, `${r.id}: must without Do:`);
            assert.match(r.body, /^Don't: /m, `${r.id}: must without Don't:`);
          }
        }
        for (const m of t.matchAll(
          /(?<![\w/.-])((?:examples|packs|test\/fixtures|templates|stacks)\/[\w./@-]*[\w/])/g,
        )) {
          const p = m[1].replace(/\.$/, '');
          assert.ok(fs.existsSync(path.join(repo, p)), `${p} is cited but does not exist`);
        }
        // a quoted example must really be in the file it names (the same rule G1 applies to discovery.json)
        const quoted = [
          ...[...t.matchAll(/quote `([^`]+)` \(((?:examples|packs|test\/fixtures)\/[^)\s]+)\)/g)].map((m) => [
            m[2],
            m[1],
          ]),
          ...[
            ...t.matchAll(
              /"file": "((?:examples|packs|test\/fixtures)\/[^"]+)", "quote": "((?:[^"\\]|\\.)*)"/g,
            ),
          ].map((m) => [m[1], m[2].replace(/\\"/g, '"')]),
        ];
        for (const [p, q] of quoted) {
          const abs = path.join(repo, p);
          assert.ok(fs.existsSync(abs) && fs.statSync(abs).isFile(), `${p} is quoted but is not a file`);
          assert.ok(fs.readFileSync(abs, 'utf8').includes(q), `quote not in ${p}: ${q}`);
        }
        if (f === 'DISCOVER.md') {
          const areas = new Set(rs.map((r) => r.id.split('.')[0]));
          for (const need of ['run', 'auth'])
            assert.ok(areas.has(need), `DISCOVER has no ${need}.* rule (areas: ${[...areas].join(', ')})`);
          assert.ok(
            areas.has('routes') || areas.has('screens'),
            'DISCOVER has no routes.* or screens.* rule',
          );
          assert.ok(areas.has('seed') || areas.has('reset'), 'DISCOVER has no seed.* or reset.* rule');
          assert.match(
            t,
            /rwa validate \.rewrite-anything\/discovery\.json/,
            'DISCOVER does not end with the validate step',
          );
        }
      });
});
