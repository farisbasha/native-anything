import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { surfacesLine } from '../src/core/packs/catalog.js';
import { checkPack, type Finding } from '../src/core/packs/check.js';
import { packCheck } from '../src/core/packs/commands.js';
import { listPackDirs, parseManifest } from '../src/core/packs/manifest.js';
import { validateAgainst } from '../src/core/schema/validate.js';
import { ledgerOf } from './helpers/ledger.js';
import { type Manifest, makePack, repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const mk = (edit?: (m: Manifest, dir: string) => void) => makePack(tmp, edit);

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
    assert.equal(r.mappings.total, 3);
    assert.equal(r.mappings.withEvidence, 3);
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
    const r = checkPack(mk());
    assert.deepEqual(r.findings, []);
    assert.equal(r.effective, 'experimental');
  });

  it('reports schema problems with their path', () => {
    const r = checkPack(
      mk((m) => {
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
    assert.equal(checkPack(mk((m) => (m.maintainers = []))).ok, false);
    assert.equal(checkPack(mk((m) => (m.maintainers = ['@octocat']))).ok, false);
  });

  it('rejects invalid YAML', () => {
    const dir = mk();
    fs.writeFileSync(path.join(dir, 'pack.yaml'), 'id: [unclosed\n');
    const r = checkPack(dir);
    assert.equal(r.ok, false);
    assert.match(r.findings[0].message, /not valid YAML/);
  });

  it('id must equal the folder name', () => {
    const dir = mk();
    const moved = path.join(path.dirname(dir), 'other-to-pack');
    fs.renameSync(dir, moved);
    assert.ok(has(checkPack(moved), 'id-folder', 'error'));
  });

  it('lists every missing required file and folder', () => {
    const dir = mk();
    for (const f of ['SKILL.md', 'AGENTS.md']) fs.rmSync(path.join(dir, f));
    for (const d of ['checklists', 'proof']) fs.rmSync(path.join(dir, d), { recursive: true });
    const r = checkPack(dir);
    const files = r.findings
      .filter((f) => f.code === 'missing-file' || f.code === 'missing-dir')
      .map((f) => f.file);
    assert.deepEqual(files.sort(), ['SKILL.md', 'checklists/', 'proof/']);
  });

  it('the AGENTS.md snippet is deprecated: optional, but checked when a pack has or declares one', () => {
    const none = mk();
    fs.rmSync(path.join(none, 'AGENTS.md'));
    assert.deepEqual(
      checkPack(none).findings.filter((f) => f.level === 'error'),
      [],
    );
    const declared = mk((m) => {
      m.entry = { agents_snippet: 'AGENT-NOTES.md' };
    });
    assert.ok(
      checkPack(declared).findings.some((f) => f.code === 'missing-file' && f.file === 'AGENT-NOTES.md'),
    );
    const empty = mk();
    fs.writeFileSync(path.join(empty, 'AGENTS.md'), 'x\n');
    assert.ok(has(checkPack(empty), 'agents-empty', 'error'));
  });

  it('needs a mapping file and a licence file in examples/', () => {
    const dir = mk();
    fs.rmSync(path.join(dir, 'mappings/a.md'));
    fs.rmSync(path.join(dir, 'examples/LICENSE.md'));
    const r = checkPack(dir);
    assert.ok(has(r, 'no-mappings', 'error'));
    assert.ok(has(r, 'no-licence-file', 'error'));
  });

  it('flags scripts outside snippets/ and examples/, but allows them inside', () => {
    const dir = mk((_m, d) => {
      fs.mkdirSync(path.join(d, 'snippets'), { recursive: true });
      fs.writeFileSync(path.join(d, 'snippets/build.sh'), 'echo ok\n');
    });
    assert.ok(!has(checkPack(dir), 'engine-code'));
    fs.writeFileSync(path.join(dir, 'mappings/run.py'), 'print(1)\n');
    const r = checkPack(dir);
    assert.ok(has(r, 'engine-code', 'error'));
  });

  it('rejects symbolic links', () => {
    const dir = mk();
    fs.symlinkSync('/etc/hosts', path.join(dir, 'mappings/hosts.md'));
    assert.ok(has(checkPack(dir), 'symlink', 'error'));
  });

  it('warns about logo files', () => {
    const dir = mk();
    fs.writeFileSync(path.join(dir, 'proof/vendor-logo.svg'), '<svg/>');
    assert.ok(has(checkPack(dir), 'logo', 'warn'));
  });
});

describe('pack check: links and style', () => {
  it('flags broken relative links and links that leave the repository', () => {
    const dir = mk();
    fs.appendFileSync(
      path.join(dir, 'mappings/a.md'),
      '\nSee [gone](missing.md) and [out](../../../../etc/passwd).\n',
    );
    const r = checkPack(dir);
    assert.ok(has(r, 'broken-link', 'error'));
    assert.ok(has(r, 'link-path', 'error'));
  });

  it('accepts https links without touching the network, warns on http, rejects junk', () => {
    const dir = mk();
    fs.appendFileSync(
      path.join(dir, 'mappings/a.md'),
      '\n[ok](https://example.com/x) [plain](http://example.com/x)\n',
    );
    const r = checkPack(dir);
    assert.ok(!has(r, 'broken-link'));
    assert.ok(has(r, 'link-scheme', 'warn'));
  });

  it('style: em dash, emoji, hype words and exclamation marks are warnings, code is exempt', () => {
    const dir = mk();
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
    const dir = mk();
    fs.writeFileSync(path.join(dir, 'checklists/pre.md'), '## Start\n\n#### Deep\n');
    const msgs = checkPack(dir)
      .findings.filter((f) => f.code === 'style')
      .map((f) => f.message);
    assert.ok(msgs.some((m) => m.includes('exactly one # heading')));
    assert.ok(msgs.some((m) => m.includes('jumps from 2 to 4')));
  });

  it('SKILL.md front matter: name must match, description length', () => {
    const dir = mk();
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
    const dir = mk();
    fs.writeFileSync(path.join(dir, 'mappings/b.md'), '# B\n');
    const r = checkPack(dir);
    assert.ok(has(r, 'evidence', 'warn'));
    assert.deepEqual(r.mappings, { total: 2, withEvidence: 1 });
  });

  it('a row that only links the mapping file itself is not evidence', () => {
    const dir = mk();
    fs.writeFileSync(path.join(dir, 'mappings/README.md'), '# M\n\n| [a.md](a.md) | nothing |\n');
    assert.ok(has(checkPack(dir), 'evidence'));
  });

  it('a copyleft sample licence passes only when an example folder carries that licence', () => {
    const withLicence = (text: string) =>
      checkPack(
        mk((m, dir) => {
          m.examples = { licence: 'MIT AND GPL-2.0-or-later', source: 'x/y' };
          fs.mkdirSync(path.join(dir, 'examples/site'), { recursive: true });
          fs.writeFileSync(path.join(dir, 'examples/site/LICENSE'), text);
        }),
      );
    assert.ok(has(withLicence('MIT License'), 'licence-copyleft', 'error'));
    assert.ok(!has(withLicence('GNU GENERAL PUBLIC LICENSE, GPL-2.0-or-later'), 'licence-copyleft'));
  });

  it('copyleft sample licences fail, NOASSERTION and unknown licences warn', () => {
    assert.ok(
      has(
        checkPack(mk((m) => (m.examples = { licence: 'GPL-3.0-only', source: 'x/y' }))),
        'licence-copyleft',
        'error',
      ),
    );
    assert.ok(
      has(
        checkPack(mk((m) => (m.examples = { licence: 'AGPL-3.0', source: 'x/y' }))),
        'licence-copyleft',
        'error',
      ),
    );
    assert.ok(
      has(checkPack(mk((m) => (m.examples = { licence: 'NOASSERTION', source: 'x/y' }))), 'licence', 'warn'),
    );
    assert.ok(
      has(checkPack(mk((m) => (m.examples = { licence: 'Artistic-2.0', source: 'x/y' }))), 'licence', 'warn'),
    );
    assert.ok(
      !has(checkPack(mk((m) => (m.examples = { licence: 'Apache-2.0 OR MIT', source: 'x/y' }))), 'licence'),
    );
  });

  it('proof paths must be relative and stay inside the repository', () => {
    assert.ok(has(checkPack(mk((m) => (m.proof = { report: '/etc/passwd' }))), 'proof-path', 'error'));
    assert.ok(
      has(checkPack(mk((m) => (m.proof = { report: '../../../../../etc/passwd' }))), 'proof-path', 'error'),
    );
    assert.ok(has(checkPack(mk((m) => (m.proof = { report: 'proof/nope.json' }))), 'proof-missing', 'error'));
  });
});

describe('pack check: surfaces', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const codes = (dir: string) => checkPack(dir).findings.map((f) => `${f.level}:${f.code}`);
  const flutter = (m: Manifest) => {
    m.to = { framework: 'flutter', platform: 'android', tested_versions: ['3.50'] };
  };

  it('--strict requires surfaces for an app pack whose target has no default, so it cannot be verified', () => {
    const led = ledgerOf(tmp, 'strict-surfaces', [{ recorded: '2026-12-10T00:00:00.000Z' }]);
    const open = mk();
    assert.equal(checkPack(open, { now, ledger: led }).effective, 'verified', 'not strict: as before');
    const r = checkPack(open, { now, ledger: led, strict: true });
    assert.ok(r.findings.some((f) => f.code === 'surfaces-required' && f.level === 'error'));
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /error\(s\) in this check/);
    const declared = mk((m) => {
      m.surfaces = ['android'];
    });
    assert.ok(!checkPack(declared, { strict: true }).findings.some((f) => f.code === 'surfaces-required'));
    // a known target needs nothing
    assert.ok(!checkPack(mk(flutter), { strict: true }).findings.some((f) => f.code === 'surfaces-required'));
  });

  it('to.platform has to be one of the declared surfaces', () => {
    const bad = mk((m) => {
      flutter(m);
      m.surfaces = ['ios'];
    });
    assert.ok(codes(bad).includes('error:surfaces-target'));
    assert.ok(!codes(mk(flutter)).some((c) => c.includes('surfaces-')));
  });

  it('a Flutter pack with an iOS pass only stays experimental and says what is missing; the catalog line is honest', () => {
    const IOS = 'iOS proof (hosted macOS)';
    const led = ledgerOf(tmp, 'fl-ios', [
      { surface: 'ios', workflow: IOS, recorded: '2026-12-10T00:00:00.000Z' },
    ]);
    const r = checkPack(mk(flutter), { now, ledger: led });
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /no android proof yet/);
    assert.equal(surfacesLine(r.surfaces), 'iOS ✓, Android ✗ (no proof yet)');
  });
});

describe('pack check: status comes from the proof ledger', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const pass = { recorded: '2026-12-10T00:00:00.000Z' };
  const led = (name: string, entries: Parameters<typeof ledgerOf>[2]) => ledgerOf(tmp, name, entries);

  it('a pack with a passing attested ledger entry is verified', () => {
    const r = checkPack(mk(), { now, ledger: led('ok', [pass]) });
    assert.equal(r.effective, 'verified');
    assert.deepEqual(
      r.demotions.filter((d) => !/stable/.test(d)),
      [],
    );
    assert.equal(r.proof?.provenance, 'attested');
    assert.ok(!has(r, 'status-demoted'));
  });

  it('without a ledger nothing is verified, whatever pack.yaml says', () => {
    const r = checkPack(
      mk((m) => {
        m.status = 'stable';
        m.proof = {
          report: 'proof/proof-report.v0.json',
          reproduced_in_ci: true,
          ci_run: 'https://github.com/farisbasha/rewrite-anything/actions/runs/1',
        };
      }),
      { now },
    );
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /no proof ledger was read/);
    assert.ok(has(r, 'typed-status', 'warn'));
    assert.ok(has(r, 'status-demoted', 'warn'));
  });

  it('typed status and CI fields are ignored even when a ledger exists for another pack', () => {
    const r = checkPack(
      mk((m) => {
        m.status = 'verified';
        m.proof = {
          reproduced_in_ci: true,
          ci_run: 'https://github.com/farisbasha/rewrite-anything/actions/runs/1',
        };
      }),
      { now, ledger: led('other', [{ ...pass, pack: 'gamma-to-delta' }]) },
    );
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /no entry in the proof ledger/);
  });

  it('a failing or erroring latest proof demotes, and a later green run restores', () => {
    const failing = checkPack(mk(), {
      now,
      ledger: led('fail', [pass, { recorded: '2026-12-15T00:00:00.000Z', kind: 'repro', result: 'fail' }]),
    });
    assert.equal(failing.effective, 'experimental');
    assert.match(failing.demotions.join(), /latest proof failed/);
    const errored = checkPack(mk(), {
      now,
      ledger: led('err', [pass, { recorded: '2026-12-15T00:00:00.000Z', kind: 'repro', result: 'error' }]),
    });
    assert.match(errored.demotions.join(), /could not run/);
    const healed = checkPack(mk(), {
      now,
      ledger: led('heal', [
        pass,
        { recorded: '2026-12-15T00:00:00.000Z', kind: 'repro', result: 'fail' },
        { recorded: '2026-12-16T00:00:00.000Z', kind: 'repro' },
      ]),
    });
    assert.equal(healed.effective, 'verified');
  });

  it('a tampered report or a hand-written fail-safe entry does not count', () => {
    const r = checkPack(mk(), { now, ledger: led('tamper', [{ ...pass, tamper: true }]) });
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /sha256/);
  });

  it('fresh entries never decide the status', () => {
    const r = checkPack(mk(), { now, ledger: led('fresh', [{ ...pass, kind: 'fresh' }]) });
    assert.equal(r.effective, 'experimental');
  });

  it('demotes for missing evidence, TODO markers, an undecided licence and hard errors', () => {
    const ledger = led('gaps', [pass]);
    const noEvidence = mk();
    fs.writeFileSync(path.join(noEvidence, 'mappings/README.md'), '# M\n');
    assert.match(checkPack(noEvidence, { now, ledger }).demotions.join(), /evidence/);
    const todo = mk();
    fs.appendFileSync(path.join(todo, 'mappings/a.md'), '\nTODO(pack) fill this in\n');
    assert.match(checkPack(todo, { now, ledger }).demotions.join(), /TODO\(pack\)/);
    const lic = checkPack(
      mk((m) => {
        m.examples = { licence: 'NOASSERTION', source: 'x/y' };
      }),
      { now, ledger },
    );
    assert.equal(lic.effective, 'experimental');
    const dir = mk();
    fs.rmSync(path.join(dir, 'SKILL.md'));
    assert.equal(checkPack(dir, { now, ledger }).effective, 'experimental');
  });

  it('stable needs two maintainers, three passing proofs in a row (two scheduled) and a recent one', () => {
    const three = [
      { recorded: '2026-11-01T00:00:00.000Z' },
      { recorded: '2026-11-15T00:00:00.000Z', kind: 'repro' as const },
      { recorded: '2026-12-10T00:00:00.000Z', kind: 'repro' as const },
    ];
    const two = (m: Manifest) => {
      m.maintainers = ['octocat', 'hubot'];
    };
    assert.equal(checkPack(mk(two), { now, ledger: led('s3', three) }).effective, 'stable');
    const one = checkPack(mk(), { now, ledger: led('s3b', three) });
    assert.equal(one.effective, 'verified');
    assert.match(one.demotions.join(), /two maintainers/);
    const few = checkPack(mk(two), { now, ledger: led('s1', [pass]) });
    assert.equal(few.effective, 'verified');
    assert.match(few.demotions.join(), /passing proofs in a row/);
    const old = checkPack(mk(two), { now: new Date('2027-09-01T00:00:00Z'), ledger: led('s3c', three) });
    assert.equal(old.effective, 'verified');
    assert.match(old.demotions.join(), /last 180 days/);
  });

  it('a second application: passing on both is "proven on 2 applications"; one failing application is named and demotes', () => {
    const both = checkPack(mk(), {
      now,
      ledger: led('two', [pass, { ...pass, app: 'driftnote', recorded: '2026-12-12T00:00:00.000Z' }]),
    });
    assert.equal(both.effective, 'verified');
    assert.equal(
      both.proof?.recorded,
      pass.recorded,
      "the proof the catalog links is the first application's",
    );
    assert.deepEqual(
      both.proof?.applications.map((a) => [a.app, a.result]),
      [
        ['', 'pass'],
        ['driftnote', 'pass'],
      ],
    );
    const split = checkPack(mk(), {
      now,
      ledger: led('two-fail', [
        pass,
        { app: 'driftnote', result: 'fail', recorded: '2026-12-12T00:00:00.000Z' },
      ]),
    });
    assert.equal(split.effective, 'experimental');
    assert.match(split.demotions.join(), /latest proof of application "driftnote" failed/);
    assert.deepEqual(
      split.proof?.applications.map((a) => [a.app, a.result]),
      [
        ['', 'pass'],
        ['driftnote', 'fail'],
      ],
    );
  });

  it('a newer pass on another application never restores an application whose latest proof failed', () => {
    const r = checkPack(mk(), {
      now,
      ledger: led('mask', [
        pass,
        { recorded: '2026-12-12T00:00:00.000Z', kind: 'repro', result: 'fail' },
        { app: 'driftnote', recorded: '2026-12-14T00:00:00.000Z' },
      ]),
    });
    assert.equal(r.effective, 'experimental');
    assert.match(r.demotions.join(), /latest proof failed/);
    // the application that fails comes back by passing itself
    const healed = checkPack(mk(), {
      now,
      ledger: led('mask-heal', [
        pass,
        { recorded: '2026-12-12T00:00:00.000Z', kind: 'repro', result: 'fail' },
        { app: 'driftnote', recorded: '2026-12-14T00:00:00.000Z' },
        { recorded: '2026-12-15T00:00:00.000Z', kind: 'repro' },
      ]),
    });
    assert.equal(healed.effective, 'verified');
  });

  it('stable counts one application in a row and the oldest application decides the age', () => {
    const two = (m: Manifest) => {
      m.maintainers = ['octocat', 'hubot'];
    };
    const mixed = [
      { recorded: '2026-11-01T00:00:00.000Z' },
      { app: 'driftnote', recorded: '2026-11-15T00:00:00.000Z', kind: 'repro' as const },
      { app: 'driftnote', recorded: '2026-12-10T00:00:00.000Z', kind: 'repro' as const },
    ];
    const r = checkPack(mk(two), { now, ledger: led('mix', mixed) });
    assert.equal(r.effective, 'verified');
    assert.match(r.demotions.join(), /passing proofs in a row/);
    const stale = checkPack(mk(two), {
      now: new Date('2027-06-01T00:00:00Z'),
      ledger: led('mix-old', [
        { recorded: '2026-11-01T00:00:00.000Z' },
        { app: 'driftnote', recorded: '2027-05-30T00:00:00.000Z' },
      ]),
    });
    assert.match(stale.demotions.join(), /last 180 days/);
  });

  it('--strict fails on a typed status that the ledger does not back, but not on a clean experimental pack', () => {
    const dir = mk((m) => {
      m.status = 'verified';
    });
    const clean = mk((m) => {
      m.surfaces = ['android'];
    });
    const log = console.log;
    console.log = () => {};
    try {
      const ledger = led('strict', []);
      assert.equal(packCheck(dir, {}, { ledger }), 0);
      assert.equal(packCheck(dir, { strict: true }, { ledger }), 1);
      assert.equal(packCheck(clean, { strict: true }, { ledger }), 0);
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

  it('ci_run is still schema-checked while it is tolerated', () => {
    const dir = mk((m) => (m.proof = { reproduced_in_ci: true, ci_run: 'https://example.com/run/1' }));
    assert.equal(checkPack(dir).ok, false);
  });
});

describe('pack check: rules (manifest version, rules, evals; docs/rules/STYLE.md)', () => {
  it('a manifest with version, rules and evals validates', () => {
    const dir = mk((m) => {
      (m as Record<string, unknown>).version = '0.3.0';
      (m as Record<string, unknown>).rules = { files: [] };
      (m as Record<string, unknown>).evals = ['evals/none'];
    });
    const r = checkPack(dir);
    assert.ok(!has(r, 'manifest-schema'), JSON.stringify(r.findings));
  });

  it('a duplicate rule id in a mapping table is an error', () => {
    const dir = mk();
    fs.mkdirSync(path.join(dir, 'mappings'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'mappings', 'query.md'),
      '---\nwhen: phase=port, mode=api\nlevel: should\ncheck: review\nevidence: x\n---\n| id | A | B | Why |\n|---|---|---|---|\n| query.01 | a | b | c |\n| query.01 | a | b | c |\n',
    );
    const r = checkPack(dir);
    assert.ok(has(r, 'rules:duplicate-id', 'error'), JSON.stringify(r.findings));
  });

  it('every pack in the repository has no rule errors', () => {
    for (const id of listPackDirs(repo).map((d) => path.basename(d))) {
      const r = checkPack(path.join(repo, 'packs', id));
      assert.deepEqual(
        r.findings.filter((f) => f.code.startsWith('rules:')),
        [],
        id,
      );
    }
  });
});

describe('pack check: the first application', () => {
  const withWebProofs = (apps: (string | undefined)[]) =>
    mk((_m, dir) => {
      apps.forEach((app, i) => {
        const folder = path.join(dir, 'examples', `sample${i}`);
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(
          path.join(folder, 'web-proof.json'),
          JSON.stringify({ id: `alpha-to-beta-sample${i}`, ...(app ? { app } : {}) }),
        );
      });
    });
  const codes = (dir: string) => checkPack(dir).findings.filter((f) => f.code === 'first-application');

  it('accepts a first application without "app" and later ones with their own', () => {
    assert.deepEqual(codes(withWebProofs([undefined])), []);
    assert.deepEqual(codes(withWebProofs([undefined, 'empadmin', 'shop'])), []);
  });

  it('fails a pack whose only web proof sets "app"', () => {
    const f = codes(withWebProofs(['conduit']));
    assert.equal(f.length, 1);
    assert.equal(f[0].level, 'error');
    assert.match(f[0].message, /every web proof sets "app"/);
  });

  it('fails a pack where every application names itself, so none is the first', () => {
    assert.equal(codes(withWebProofs(['job-listing', 'empadmin'])).length, 1);
  });

  it('fails two web proofs without "app", and two with the same one', () => {
    assert.match(codes(withWebProofs([undefined, undefined]))[0].message, /2 web proofs have no "app"/);
    assert.match(codes(withWebProofs([undefined, 'shop', 'shop']))[0].message, /is set by both/);
  });
});
