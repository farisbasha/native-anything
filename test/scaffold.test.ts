import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { checkPack } from '../src/core/packs/check.js';
import {
  parsePackId,
  pascalCase,
  renderPack,
  renderProfile,
  scaffoldPack,
  scaffoldProfile,
  scaffoldWebProof,
  titleCase,
} from '../src/core/packs/scaffold.js';

const repo = path.resolve(import.meta.dirname, '../..');
const expectedDir = path.join(repo, 'test/expected');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-scaffold-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** One text blob per tree: easy to diff, stable order. Regenerate with UPDATE_SNAPSHOTS=1. */
const dump = (files: Map<string, string>): string =>
  [...files].map(([k, v]) => `===== ${k} =====\n${v}`).join('\n');

function snapshot(name: string, actual: string): void {
  const f = path.join(expectedDir, name);
  if (process.env.UPDATE_SNAPSHOTS) {
    fs.mkdirSync(expectedDir, { recursive: true });
    fs.writeFileSync(f, actual);
  }
  assert.equal(
    actual,
    fs.readFileSync(f, 'utf8'),
    `${name} changed: run with UPDATE_SNAPSHOTS=1 if intended`,
  );
}

describe('names', () => {
  it('parses <from>-to-<to>', () => {
    assert.deepEqual(parsePackId('Expo-to-SwiftUI'), { id: 'expo-to-swiftui', from: 'expo', to: 'swiftui' });
    assert.deepEqual(parsePackId('react-native-to-jetpack-compose'), {
      id: 'react-native-to-jetpack-compose',
      from: 'react-native',
      to: 'jetpack-compose',
    });
  });
  it('rejects ambiguous or malformed names', () => {
    for (const bad of [
      'expo',
      'a-to-b-to-c',
      '-to-b',
      'a-to-',
      'a_b-to-c',
      'a--b-to-c',
      'a b-to-c',
      '../x-to-y',
    ])
      assert.throws(() => parsePackId(bad), /pack name|exactly one/, bad);
  });
  it('title and pascal case', () => {
    assert.equal(titleCase('react-native'), 'React Native');
    assert.equal(pascalCase('react-native'), 'ReactNative');
  });
  it('product names keep their own casing, identifiers stay plain', () => {
    assert.equal(titleCase('express'), 'Express');
    assert.equal(titleCase('nestjs'), 'NestJS');
    assert.equal(titleCase('fastapi'), 'FastAPI');
    assert.equal(titleCase('swiftui'), 'SwiftUI');
    assert.equal(titleCase('nextjs-api'), 'Next.js API');
    assert.equal(titleCase('aspnetcore'), 'ASP.NET Core');
    assert.equal(pascalCase('nextjs'), 'Nextjs');
  });
});

describe('pack scaffold', () => {
  it('app pack tree matches the committed snapshot', () => {
    snapshot('pack-app.txt', dump(renderPack({ name: 'alpha-to-beta', maintainer: 'octocat' }).files));
  });
  it('api pack tree matches the committed snapshot', () => {
    snapshot(
      'pack-api.txt',
      dump(renderPack({ name: 'alpha-to-beta', mode: 'api', maintainer: 'octocat' }).files),
    );
  });
  it('writes the rule format of the gold packs: front matter, rule ids, a rules table', () => {
    for (const mode of ['app', 'api'] as const) {
      const { files } = renderPack({ name: 'express-to-nestjs', mode });
      for (const f of [
        'checklists/pre-port.md',
        'checklists/per-unit.md',
        'checklists/done-when.md',
        'mappings/concepts.md',
      ]) {
        const text = files.get(f) as string;
        assert.match(
          text,
          /^---\nwhen: phase=[a-z|]+, mode=(app|api)\nlevel: (should|must)\ncheck: .+\nevidence: .+\n---\n/,
          f,
        );
      }
      assert.match(files.get('checklists/pre-port.md') as string, /^- pre-port\.01 /m);
      assert.match(files.get('mappings/concepts.md') as string, /^\| id \| Express \| NestJS \| Why \|$/m);
      assert.match(files.get('mappings/concepts.md') as string, /^\| routing\.01 \|/m);
      assert.match(files.get('SKILL.md') as string, /## Rules in this pack\n[\s\S]*`pre-port\.\*` \(3\)/);
      assert.ok(!/Nestjs/.test([...files.values()].join('\n')), 'no half-cased product name');
    }
  });
  it('writes the folder, and a fresh pack passes pack check as experimental (warnings only)', () => {
    const r = scaffoldPack({ name: 'alpha-to-beta', maintainer: '@octocat', root: tmp });
    assert.equal(r.dir, path.join(tmp, 'packs', 'alpha-to-beta'));
    assert.ok(r.files.includes('SKILL.md') && r.files.includes('snippets/README.md'));
    const c = checkPack(r.dir);
    // the only way a fresh pack can fail is the repo-relative proof link: it uses an https URL
    assert.deepEqual(
      c.findings.filter((f) => f.level === 'error'),
      [],
    );
    assert.equal(c.ok, true);
    assert.equal(c.effective, 'experimental');
    assert.ok(c.findings.some((f) => f.code === 'todo'));
    assert.ok(c.findings.some((f) => f.code === 'evidence'));
    assert.equal(fs.readFileSync(path.join(r.dir, 'pack.yaml'), 'utf8').includes('- octocat'), true);
  });
  it('api packs have no snippets folder and pass the check too', () => {
    const r = scaffoldPack({ name: 'gamma-to-delta', mode: 'api', root: tmp });
    assert.ok(!r.files.some((f) => f.startsWith('snippets/')));
    assert.equal(checkPack(r.dir).ok, true);
  });
  it('a verified claim on a fresh scaffold is ignored: the ledger decides', () => {
    const r = scaffoldPack({ name: 'eps-to-zeta', root: tmp });
    const y = path.join(r.dir, 'pack.yaml');
    fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace('maintainers:', 'status: verified\nmaintainers:'));
    const c = checkPack(r.dir);
    assert.equal(c.effective, 'experimental');
    assert.equal(c.ok, true);
    assert.ok(c.findings.some((f) => f.code === 'typed-status'));
  });
  it('a fresh scaffold carries no typed status', () => {
    const r = scaffoldPack({ name: 'eta-to-theta', root: tmp });
    assert.ok(!/^status:/m.test(fs.readFileSync(path.join(r.dir, 'pack.yaml'), 'utf8')));
  });
  it('refuses to overwrite and rejects an unknown mode', () => {
    assert.throws(() => scaffoldPack({ name: 'alpha-to-beta', root: tmp }), /already exists/);
    assert.throws(() => renderPack({ name: 'a-to-b', mode: 'web' as 'app' }), /--mode/);
  });
});

describe('profile scaffold', () => {
  it('app profile tree matches the committed snapshot', () => {
    const { files } = renderProfile({ framework: 'flutter' });
    snapshot('profile-app.txt', dump(files));
  });
  it('api profile tree matches the committed snapshot', () => {
    snapshot('profile-api.txt', dump(renderProfile({ framework: 'laravel', mode: 'api' }).files));
  });
  it('writes into src/modes/<mode>/profiles and a test file, and refuses outside the repo', () => {
    assert.throws(() => scaffoldProfile({ framework: 'flutter', root: tmp }), /src\/modes/);
    fs.mkdirSync(path.join(tmp, 'src/modes/app'), { recursive: true });
    const r = scaffoldProfile({ framework: 'flutter', root: tmp });
    assert.ok(fs.existsSync(path.join(tmp, 'src/modes/app/profiles/flutter/build.ts')));
    assert.ok(fs.existsSync(path.join(tmp, 'test/profile-flutter.test.ts')));
    assert.ok(r.files.includes('test/profile-flutter.test.ts'));
    assert.throws(() => scaffoldProfile({ framework: 'flutter', root: tmp }), /already exists/);
  });
  it('rejects bad framework names', () => {
    assert.throws(() => renderProfile({ framework: 'Foo Bar' }), /framework/);
  });
});

describe('rwa new web-proof', () => {
  const sandbox = () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-newwp-'));
    fs.mkdirSync(path.join(root, 'packs', 'vue-to-react'), { recursive: true });
    fs.writeFileSync(path.join(root, 'packs', 'vue-to-react', 'pack.yaml'), 'id: vue-to-react\n');
    return root;
  };

  it('writes a folder that web-proof check accepts, scripts executable, every placeholder marked TODO(proof)', () => {
    const root = sandbox();
    const r = scaffoldWebProof({ pack: 'vue-to-react', name: 'shop', root });
    for (const f of [
      'web-proof.json',
      'build-original.sh',
      'build-port.sh',
      'flow.json',
      'gate.sh',
      'README.md',
    ])
      assert.ok(r.files.includes(f), f);
    assert.ok(fs.statSync(path.join(r.dir, 'build-port.sh')).mode & 0o100);
    const m = JSON.parse(fs.readFileSync(path.join(r.dir, 'web-proof.json'), 'utf8'));
    assert.equal(m.id, 'vue-to-react-shop');
    assert.equal(m.failOn, 'none');
    assert.match(fs.readFileSync(path.join(r.dir, 'README.md'), 'utf8'), /TODO\(proof\)/);
    assert.match(fs.readFileSync(path.join(r.dir, 'build-original.sh'), 'utf8'), /TODO\(proof\)/);
  });

  it('refuses a missing pack, a bad name and an existing folder', () => {
    const root = sandbox();
    assert.throws(() => scaffoldWebProof({ pack: 'angular-to-react', name: 'a', root }), /not found/);
    assert.throws(() => scaffoldWebProof({ pack: 'vue-to-react', name: 'Bad Name', root }), /lower-case/);
    scaffoldWebProof({ pack: 'vue-to-react', name: 'shop', root });
    assert.throws(() => scaffoldWebProof({ pack: 'vue-to-react', name: 'shop', root }), /already exists/);
  });
});
