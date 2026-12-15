import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import YAML from 'yaml';

import { checkPack, type Finding } from '../src/core/packs/check.js';
import { packCheck } from '../src/core/packs/commands.js';
import { parseManifest } from '../src/core/packs/manifest.js';
import { validateAgainst } from '../src/core/schema/validate.js';

const repo = path.resolve(import.meta.dirname, '../..');
const goldReport = path.join(repo, 'examples/streakly-swiftui/parity/parity-report.v0.json');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-pack-'));
after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

let n = 0;
type Manifest = Record<string, unknown>;

/** Builds a pack that passes every check at status "experimental" and returns its folder. */
function makePack(edit?: (m: Manifest, dir: string) => void): string {
  const dir = path.join(tmpRoot, `case${n++}`, 'alpha-to-beta');
  const w = (f: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  };
  const manifest: Manifest = {
    schema_version: 0,
    id: 'alpha-to-beta',
    title: 'Alpha to Beta',
    mode: 'app',
    from: { framework: 'alpha', tested_versions: ['Alpha 1'] },
    to: { framework: 'beta', tested_versions: ['Beta 2'] },
    status: 'experimental',
    maintainers: ['octocat'],
    examples: { licence: 'MIT', source: 'this repository' },
    proof: { report: 'proof/parity-report.v0.json', reproduced_in_ci: false },
  };
  w(
    'SKILL.md',
    '---\nname: rewrite-anything-alpha-to-beta\ndescription: Port an Alpha app to Beta one unit at a time. Use when asked to move Alpha code to Beta.\n---\n\n# Alpha to Beta\n\nRun `rwa parity home`.\n',
  );
  w('AGENTS.md', 'Use the alpha-to-beta pack: read SKILL.md first.\n');
  w('poster.json', '{"title":"Alpha to Beta"}');
  w(
    'mappings/README.md',
    '# Mappings\n\n| Mapping | Evidence |\n|---|---|\n| [a.md](a.md) | [note](../proof/README.md) |\n',
  );
  w('mappings/a.md', '# A\n\n## Rule\n\nWrite it like this.\n');
  w('checklists/pre.md', '# Before\n\n- Tests pass\n');
  w('examples/LICENSE.md', '# Licence\n\nThe sample is MIT licensed, see the source.\n');
  w('proof/README.md', '# Proof\n\nNothing yet.\n');
  fs.copyFileSync(goldReport, path.join(dir, 'proof', 'parity-report.v0.json'));
  edit?.(manifest, dir);
  w('pack.yaml', YAML.stringify(manifest));
  return dir;
}

const has = (r: { findings: Finding[] }, code: string, level?: string) =>
  r.findings.some((f) => f.code === code && (!level || f.level === level));

describe('pack check: the gold pack', () => {
  it('expo-to-swiftui passes and is counted as experimental', () => {
    const r = checkPack(path.join(repo, 'packs/expo-to-swiftui'));
    assert.deepEqual(
      r.findings.filter((f) => f.level === 'error'),
      [],
    );
    assert.equal(r.ok, true);
    assert.equal(r.effective, 'experimental');
    assert.equal(r.mappings.total, 2);
    assert.equal(r.mappings.withEvidence, 2);
  });

  it('the CLI exits 0 on the gold pack and prints JSON', () => {
    const cli = path.join(repo, 'dist/src/cli.js');
    const out = spawnSync(process.execPath, [cli, 'pack', 'check', 'packs/expo-to-swiftui', '--json'], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(out.status, 0, out.stderr);
    const j = JSON.parse(out.stdout);
    assert.equal(j.ok, true);
    assert.equal(j.packs[0].id, 'expo-to-swiftui');
  });
});

describe('pack check: structure', () => {
  it('a minimal pack is ok with no findings', () => {
    const r = checkPack(makePack());
    assert.deepEqual(r.findings, []);
    assert.equal(r.effective, 'experimental');
  });

  it('reports schema problems with their path', () => {
    const r = checkPack(
      makePack((m) => {
        m.id = 'Bad_ID';
        delete m.maintainers;
        m.mode = 'web';
      }),
    );
    assert.equal(r.ok, false);
    const msgs = r.findings.map((f) => f.message).join('\n');
    assert.match(msgs, /\$\.id: "Bad_ID" does not match/);
    assert.match(msgs, /missing required "maintainers"/);
    assert.match(msgs, /\$\.mode: must be one of/);
  });

  it('rejects an empty maintainers list and a bad handle', () => {
    assert.equal(checkPack(makePack((m) => (m.maintainers = []))).ok, false);
    assert.equal(checkPack(makePack((m) => (m.maintainers = ['@octocat']))).ok, false);
  });

  it('rejects invalid YAML', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'pack.yaml'), 'id: [unclosed\n');
    const r = checkPack(dir);
    assert.equal(r.ok, false);
    assert.match(r.findings[0].message, /not valid YAML/);
  });

  it('id must equal the folder name', () => {
    const dir = makePack();
    const moved = path.join(path.dirname(dir), 'other-to-pack');
    fs.renameSync(dir, moved);
    assert.ok(has(checkPack(moved), 'id-folder', 'error'));
  });

  it('lists every missing required file and folder', () => {
    const dir = makePack();
    for (const f of ['SKILL.md', 'AGENTS.md']) fs.rmSync(path.join(dir, f));
    for (const d of ['checklists', 'proof']) fs.rmSync(path.join(dir, d), { recursive: true });
    const r = checkPack(dir);
    const files = r.findings
      .filter((f) => f.code === 'missing-file' || f.code === 'missing-dir')
      .map((f) => f.file);
    assert.deepEqual(files.sort(), ['AGENTS.md', 'SKILL.md', 'checklists/', 'proof/']);
  });

  it('needs a mapping file and a licence file in examples/', () => {
    const dir = makePack();
    fs.rmSync(path.join(dir, 'mappings/a.md'));
    fs.rmSync(path.join(dir, 'examples/LICENSE.md'));
    const r = checkPack(dir);
    assert.ok(has(r, 'no-mappings', 'error'));
    assert.ok(has(r, 'no-licence-file', 'error'));
  });

  it('flags scripts outside snippets/ and examples/, but allows them inside', () => {
    const dir = makePack((_m, d) => {
      fs.mkdirSync(path.join(d, 'snippets'), { recursive: true });
      fs.writeFileSync(path.join(d, 'snippets/build.sh'), 'echo ok\n');
    });
    assert.ok(!has(checkPack(dir), 'engine-code'));
    fs.writeFileSync(path.join(dir, 'mappings/run.py'), 'print(1)\n');
    const r = checkPack(dir);
    assert.ok(has(r, 'engine-code', 'error'));
  });

  it('rejects symbolic links', () => {
    const dir = makePack();
    fs.symlinkSync('/etc/hosts', path.join(dir, 'mappings/hosts.md'));
    assert.ok(has(checkPack(dir), 'symlink', 'error'));
  });

  it('warns about logo files', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'proof/vendor-logo.svg'), '<svg/>');
    assert.ok(has(checkPack(dir), 'logo', 'warn'));
  });
});

describe('pack check: links and style', () => {
  it('flags broken relative links and links that leave the repository', () => {
    const dir = makePack();
    fs.appendFileSync(
      path.join(dir, 'mappings/a.md'),
      '\nSee [gone](missing.md) and [out](../../../../etc/passwd).\n',
    );
    const r = checkPack(dir);
    assert.ok(has(r, 'broken-link', 'error'));
    assert.ok(has(r, 'link-path', 'error'));
  });

  it('accepts https links without touching the network, warns on http, rejects junk', () => {
    const dir = makePack();
    fs.appendFileSync(
      path.join(dir, 'mappings/a.md'),
      '\n[ok](https://example.com/x) [plain](http://example.com/x)\n',
    );
    const r = checkPack(dir);
    assert.ok(!has(r, 'broken-link'));
    assert.ok(has(r, 'link-scheme', 'warn'));
  });

  it('style: em dash, emoji, hype words and exclamation marks are warnings, code is exempt', () => {
    const dir = makePack();
    fs.appendFileSync(
      path.join(dir, 'mappings/a.md'),
      '\nThis is a robust rule — really!\n\n`seamless — inline`\n\n```\nsimply — fenced\n```\n\nShip it 🚀\n',
    );
    const r = checkPack(dir);
    const style = r.findings.filter((f) => f.code === 'style').map((f) => f.message);
    assert.equal(style.length, 4, style.join(' | '));
    assert.ok(style.some((m) => m.includes('em dash')));
    assert.ok(style.some((m) => m.includes('robust')));
    assert.ok(style.some((m) => m.includes('exclamation')));
    assert.ok(style.some((m) => m.includes('emoji')));
    assert.equal(r.ok, true);
  });

  it('style: one H1 and no skipped heading levels', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'checklists/pre.md'), '## Start\n\n#### Deep\n');
    const msgs = checkPack(dir)
      .findings.filter((f) => f.code === 'style')
      .map((f) => f.message);
    assert.ok(msgs.some((m) => m.includes('exactly one # heading')));
    assert.ok(msgs.some((m) => m.includes('jumps from 2 to 4')));
  });

  it('SKILL.md front matter: name must match, description length', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: wrong\ndescription: short\n---\n\n# X\n');
    const r = checkPack(dir);
    assert.ok(has(r, 'skill-name', 'error'));
    assert.ok(has(r, 'skill-description', 'error'));
    fs.writeFileSync(path.join(dir, 'SKILL.md'), '# No front matter\n');
    assert.ok(has(checkPack(dir), 'skill-frontmatter', 'error'));
  });
});

describe('pack check: evidence and licences', () => {
  it('warns when a mapping file has no evidence row', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'mappings/b.md'), '# B\n');
    const r = checkPack(dir);
    assert.ok(has(r, 'evidence', 'warn'));
    assert.deepEqual(r.mappings, { total: 2, withEvidence: 1 });
  });

  it('a row that only links the mapping file itself is not evidence', () => {
    const dir = makePack();
    fs.writeFileSync(path.join(dir, 'mappings/README.md'), '# M\n\n| [a.md](a.md) | nothing |\n');
    assert.ok(has(checkPack(dir), 'evidence'));
  });

  it('copyleft sample licences fail, NOASSERTION and unknown licences warn', () => {
    assert.ok(
      has(
        checkPack(makePack((m) => (m.examples = { licence: 'GPL-3.0-only', source: 'x/y' }))),
        'licence-copyleft',
        'error',
      ),
    );
    assert.ok(
      has(
        checkPack(makePack((m) => (m.examples = { licence: 'AGPL-3.0', source: 'x/y' }))),
        'licence-copyleft',
        'error',
      ),
    );
    assert.ok(
      has(
        checkPack(makePack((m) => (m.examples = { licence: 'NOASSERTION', source: 'x/y' }))),
        'licence',
        'warn',
      ),
    );
    assert.ok(
      has(
        checkPack(makePack((m) => (m.examples = { licence: 'Artistic-2.0', source: 'x/y' }))),
        'licence',
        'warn',
      ),
    );
    assert.ok(
      !has(
        checkPack(makePack((m) => (m.examples = { licence: 'Apache-2.0 OR MIT', source: 'x/y' }))),
        'licence',
      ),
    );
  });

  it('proof paths must be relative and stay inside the repository', () => {
    assert.ok(
      has(
        checkPack(makePack((m) => (m.proof = { report: '/etc/passwd', reproduced_in_ci: false }))),
        'proof-path',
        'error',
      ),
    );
    assert.ok(
      has(
        checkPack(
          makePack((m) => (m.proof = { report: '../../../../../etc/passwd', reproduced_in_ci: false })),
        ),
        'proof-path',
        'error',
      ),
    );
    assert.ok(
      has(
        checkPack(makePack((m) => (m.proof = { report: 'proof/nope.json', reproduced_in_ci: false }))),
        'proof-missing',
        'error',
      ),
    );
  });
});

const CI = 'https://github.com/farisbasha/rewrite-anything/actions/runs/123456';

describe('pack check: status ladder and demotion', () => {
  const verified = (m: Manifest) => {
    m.status = 'verified';
    m.proof = { report: 'proof/parity-report.v0.json', reproduced_in_ci: true, ci_run: CI };
  };
  const now = new Date('2026-12-20T00:00:00Z');

  it('a backed-up verified claim stands', () => {
    const r = checkPack(makePack(verified), { now });
    assert.equal(r.effective, 'verified');
    assert.deepEqual(r.demotions, []);
    assert.ok(!has(r, 'status-demoted'));
  });

  it('demotes verified without the CI flag, the CI run, or a valid report', () => {
    const noFlag = checkPack(
      makePack((m) => {
        verified(m);
        (m.proof as Manifest).reproduced_in_ci = false;
      }),
      { now },
    );
    assert.equal(noFlag.effective, 'experimental');
    assert.match(noFlag.demotions.join(), /reproduced_in_ci is false/);
    assert.ok(has(noFlag, 'status-demoted', 'warn'));
    assert.equal(noFlag.ok, true);

    const noRun = checkPack(
      makePack((m) => {
        verified(m);
        delete (m.proof as Manifest).ci_run;
      }),
      { now },
    );
    assert.match(noRun.demotions.join(), /ci_run/);

    const bad = makePack(verified);
    fs.writeFileSync(path.join(bad, 'proof/parity-report.v0.json'), '{"schema":"nope"}');
    const rb = checkPack(bad, { now });
    assert.equal(rb.effective, 'experimental');
    assert.ok(has(rb, 'proof-invalid', 'warn'));
  });

  it('demotes a failing report, missing evidence, TODO markers and an undecided licence', () => {
    const failing = makePack(verified);
    const rep = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
    rep.results[0].status = 'fail';
    rep.summary.pass -= 1;
    rep.summary.fail += 1;
    rep.summary.verdict = 'fail';
    fs.writeFileSync(path.join(failing, 'proof/parity-report.v0.json'), JSON.stringify(rep));
    assert.equal(checkPack(failing, { now }).effective, 'experimental');

    const noEvidence = makePack(verified);
    fs.writeFileSync(path.join(noEvidence, 'mappings/README.md'), '# M\n');
    assert.match(checkPack(noEvidence, { now }).demotions.join(), /evidence/);

    const todo = makePack(verified);
    fs.appendFileSync(path.join(todo, 'mappings/a.md'), '\nTODO(pack) fill this in\n');
    assert.match(checkPack(todo, { now }).demotions.join(), /TODO\(pack\)/);

    const lic = checkPack(
      makePack((m) => {
        verified(m);
        m.examples = { licence: 'NOASSERTION', source: 'x/y' };
      }),
      { now },
    );
    assert.equal(lic.effective, 'experimental');
  });

  it('stable needs two maintainers and a fresh report, else it is counted as verified', () => {
    const stable = (m: Manifest) => {
      verified(m);
      m.status = 'stable';
      m.maintainers = ['octocat', 'hubot'];
    };
    assert.equal(checkPack(makePack(stable), { now }).effective, 'stable');
    const one = checkPack(
      makePack((m) => {
        stable(m);
        m.maintainers = ['octocat'];
      }),
      { now },
    );
    assert.equal(one.effective, 'verified');
    assert.match(one.demotions.join(), /two maintainers/);
    const old = checkPack(makePack(stable), { now: new Date('2027-09-01T00:00:00Z') });
    assert.equal(old.effective, 'verified');
    assert.match(old.demotions.join(), /last 180 days/);
  });

  it('a pack with hard errors is never counted above experimental', () => {
    const dir = makePack(verified);
    fs.rmSync(path.join(dir, 'AGENTS.md'));
    assert.equal(checkPack(dir, { now }).effective, 'experimental');
  });

  it('--strict turns demotion into a failing exit code', () => {
    const dir = makePack((m) => {
      verified(m);
      (m.proof as Manifest).reproduced_in_ci = false;
    });
    const log = console.log;
    console.log = () => {};
    try {
      assert.equal(packCheck(dir, {}), 0);
      assert.equal(packCheck(dir, { strict: true }), 1);
    } finally {
      console.log = log;
    }
  });
});

describe('schema validator additions', () => {
  it('supports pattern, minItems and maxItems', () => {
    const s = {
      type: 'object',
      properties: {
        a: { type: 'string', pattern: '^x+$' },
        b: { type: 'array', minItems: 1, maxItems: 2 },
      },
    };
    assert.deepEqual(validateAgainst({ a: 'xx', b: [1] }, s), []);
    assert.equal(validateAgainst({ a: 'y' }, s).length, 1);
    assert.equal(validateAgainst({ b: [] }, s).length, 1);
    assert.equal(validateAgainst({ b: [1, 2, 3] }, s).length, 1);
  });

  it('parseManifest never throws on junk', () => {
    for (const t of ['', '[]', 'x', '- 1', '{{{', 'id: 1']) assert.equal(parseManifest(t).ok, false);
  });

  it('ci_run must point at this repository', () => {
    const dir = makePack((m) => (m.proof = { reproduced_in_ci: true, ci_run: 'https://example.com/run/1' }));
    assert.equal(checkPack(dir).ok, false);
  });
});
