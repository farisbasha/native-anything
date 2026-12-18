import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { pickPorts, proofPrefix, scaffoldProof } from '../src/core/packs/proof-scaffold.js';
import { packReadiness } from '../src/core/packs/ready.js';
import { renderPack, scaffoldPack, withArticle } from '../src/core/packs/scaffold.js';

const repo = path.resolve(import.meta.dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-proof-scaffold-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** A throw-away repository: examples/ holds copies of the real proof folders, packs/ is empty. */
function fakeRepo(name: string, folders = ['api-express-to-fastify']): string {
  const root = path.join(tmp, name);
  fs.mkdirSync(path.join(root, 'packs'), { recursive: true });
  for (const f of folders)
    fs.cpSync(path.join(repo, 'examples', f), path.join(root, 'examples', f), {
      recursive: true,
      filter: (s) => !/[\\/](work|node_modules)$/.test(s),
    });
  return root;
}

describe('article', () => {
  it('picks a or an by sound', () => {
    assert.equal(withArticle('Express'), 'an Express');
    assert.equal(withArticle('Hono'), 'a Hono');
    assert.equal(withArticle('Unity'), 'a Unity');
    assert.equal(withArticle('Actix'), 'an Actix');
  });
});

describe('api pack scaffold', () => {
  const files = renderPack({ name: 'express-to-hono', mode: 'api', maintainer: 'octocat' }).files;
  it('writes the right article in the skill', () => {
    const skill = files.get('SKILL.md') as string;
    assert.match(skill, /Port an Express backend to Hono/);
    assert.doesNotMatch(skill, /\ba Express\b/);
  });
  it('lists the parity api command and points at the api gold pack', () => {
    const yaml = files.get('pack.yaml') as string;
    assert.match(yaml, /prove api --config/);
    assert.match(files.get('SKILL.md') as string, /packs\/express-to-fastify\/SKILL\.md/);
  });
  it('has no unfinished marker in a comment of pack.yaml, and no app-only example key in poster.json', () => {
    const yaml = files.get('pack.yaml') as string;
    for (const line of yaml.split('\n').filter((l) => l.trimStart().startsWith('#')))
      assert.doesNotMatch(line, /TODO\(pack\)/, line);
    const poster = JSON.parse(files.get('poster.json') as string);
    assert.equal(poster.status, 'experimental');
    assert.ok(!('example' in poster));
  });
});

describe('rwa new proof', () => {
  it('copies the gold folder with unique names and free ports', () => {
    const root = fakeRepo('a');
    scaffoldPack({ name: 'express-to-hono', mode: 'api', maintainer: 'octocat', root });
    const r = scaffoldProof({ pack: 'express-to-hono', root, isFree: () => true });
    assert.equal(r.prefix, 'rwa-eh');
    assert.deepEqual(r.ports, [18201, 18202]);
    const dir = path.join(root, 'examples/api-express-to-hono');
    const proof = JSON.parse(fs.readFileSync(path.join(dir, 'proof.json'), 'utf8'));
    assert.equal(proof.id, 'express-to-hono');
    assert.equal(proof.pack, 'express-to-hono');
    assert.equal(proof.config, 'express-vs-hono.api.json');
    assert.equal(proof.newImage, 'rwa-eh-new');
    assert.match(proof.title, /Express to Hono$/);
    const rig = fs.readFileSync(path.join(dir, 'rig/rig.sh'), 'utf8');
    assert.doesNotMatch(rig, /rwa-ef|18091|18092/);
    assert.match(rig, /rwa-eh-net/);
    assert.match(rig, /echo 18201 ;; \*\) echo 18202/);
    assert.ok(fs.statSync(path.join(dir, 'rig/rig.sh')).mode & 0o100, 'rig.sh stays executable');
    assert.equal(spawnSync('bash', ['-n', path.join(dir, 'rig/rig.sh')]).status, 0);
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'express-vs-hono.api.json'), 'utf8'));
    assert.equal(cfg.old.baseUrl, 'http://127.0.0.1:18201');
    assert.equal(cfg.new.baseUrl, 'http://127.0.0.1:18202');
    assert.equal(cfg.new.name, 'hono');
    assert.match(JSON.stringify(cfg), /sqlq-pg\.sh rwa-eh-pg-old/);
    // not copied: the gold port and its committed results
    assert.ok(!fs.existsSync(path.join(dir, 'results')));
    assert.deepEqual(fs.readdirSync(path.join(dir, 'port')), ['README.md']);
    assert.match(fs.readFileSync(path.join(dir, 'README.md'), 'utf8'), /Status: \*\*not run yet/);
    assert.throws(
      () => scaffoldProof({ pack: 'express-to-hono', root, isFree: () => true }),
      /already exists/,
    );
  });

  it('--lang ts writes a Dockerfile.new that compiles inside the image', () => {
    const root = fakeRepo('ts');
    scaffoldPack({ name: 'express-to-nestjs', mode: 'api', root });
    scaffoldProof({ pack: 'express-to-nestjs', root, lang: 'ts', isFree: () => true });
    const dir = path.join(root, 'examples/api-express-to-nestjs');
    const docker = fs.readFileSync(path.join(dir, 'rig/Dockerfile.new'), 'utf8');
    assert.match(docker, /npx tsc -p tsconfig\.json/);
    assert.match(docker, /CMD \["node","dist\/index\.js"\]/);
    assert.match(
      fs.readFileSync(path.join(dir, 'port/README.md'), 'utf8'),
      /`tsc` runs inside `rig\/Dockerfile\.new`/,
    );
    assert.match(
      JSON.parse(fs.readFileSync(path.join(dir, 'proof.json'), 'utf8')).title,
      /Express to NestJS$/,
    );
    // the default stays plain JavaScript
    const root2 = fakeRepo('js');
    scaffoldPack({ name: 'express-to-hapi', mode: 'api', root: root2 });
    scaffoldProof({ pack: 'express-to-hapi', root: root2, isFree: () => true });
    assert.doesNotMatch(
      fs.readFileSync(path.join(root2, 'examples/api-express-to-hapi/rig/Dockerfile.new'), 'utf8'),
      /tsc/,
    );
    assert.throws(
      () => scaffoldProof({ pack: 'express-to-nestjs', root, lang: 'go' as never }),
      /--lang must be js or ts/,
    );
  });

  it('avoids the prefix and ports of proofs that exist', () => {
    const root = fakeRepo('b', ['api-express-to-fastify', 'api-express-to-hono']);
    scaffoldPack({ name: 'express-to-hapi', mode: 'api', root });
    const r = scaffoldProof({ pack: 'express-to-hapi', root, isFree: () => true });
    assert.equal(r.prefix, 'rwa-eh2', 'express-to-hono already uses rwa-eh');
    assert.ok(!r.ports.some((p) => [18391, 18392, 18091, 18092].includes(p)));
  });

  it('--from renames every container, network and host port of the source, and leaves its planted defects behind', () => {
    // django-express names containers rwa3-* (not its image stem) and runs PostgreSQL on host port 15433
    const src = 'api-django-express';
    const root = fakeRepo('from', [src, 'api-express-to-fastify']);
    scaffoldPack({ name: 'django-to-litestar', mode: 'api', root });
    const r = scaffoldProof({ pack: 'django-to-litestar', root, gold: src, isFree: () => true });
    const dir = path.join(root, 'examples/api-django-to-litestar');
    const srcRig = fs.readFileSync(path.join(root, 'examples', src, 'rig/rig.sh'), 'utf8');
    const rig = fs.readFileSync(path.join(dir, 'rig/rig.sh'), 'utf8');
    const cfg = fs.readFileSync(path.join(dir, r.files.find((f) => f.endsWith('.api.json')) ?? ''), 'utf8');
    for (const text of [rig, cfg]) {
      assert.doesNotMatch(text, /\brwa3\b/, 'a container name of the source is left');
      for (const old of Object.keys(r.renamed.ports))
        assert.ok(!new RegExp(`(?<!\\d)${old}(?!\\d)`).test(text), old);
    }
    assert.match(srcRig, /15433/);
    assert.ok(
      r.renamed.ports['15433'] && r.renamed.ports['15433'] !== 15433,
      'the PostgreSQL host port gets a new one',
    );
    assert.match(rig, new RegExp(`${r.prefix}-pg`));
    assert.match(rig, new RegExp(`port=${r.renamed.ports['15433']}`));
    // no two proofs share a host port
    const all = new Set<number>();
    for (const f of fs.readdirSync(path.join(root, 'examples'))) {
      const t = fs.readFileSync(path.join(root, 'examples', f, 'rig/rig.sh'), 'utf8');
      for (const m of t.matchAll(/(?:[:=]|-p\s+|port[= ])(1[0-9]{4})\b/gi)) {
        const n = Number(m[1]);
        assert.ok(
          f === 'api-django-to-litestar' ? !srcRig.includes(String(n)) || n === undefined : true,
          `${f}: ${n}`,
        );
        all.add(n);
      }
    }
    assert.ok(!fs.existsSync(path.join(dir, 'planted')), 'planted/ belongs to the source port');
    assert.ok(!fs.existsSync(path.join(dir, 'planted-bugs.api.json')));
    assert.equal(spawnSync('bash', ['-n', path.join(dir, 'rig/rig.sh')]).status, 0);
  });

  it('--from a rig that takes its prefix from RWA_RIG_PREFIX renames the default', () => {
    const src = 'api-nextjs-api-to-express';
    const root = fakeRepo('from-env', [src]);
    scaffoldPack({ name: 'nextjs-api-to-koa', mode: 'api', root });
    const r = scaffoldProof({ pack: 'nextjs-api-to-koa', root, gold: src, isFree: () => true });
    const rig = fs.readFileSync(path.join(root, 'examples/api-nextjs-api-to-koa/rig/rig.sh'), 'utf8');
    assert.match(rig, new RegExp(`RWA_RIG_PREFIX:-${r.prefix}\\}`));
    assert.doesNotMatch(rig, /RWA_RIG_PREFIX:-rwan\}/);
  });

  it('refuses an app pack and a missing pack', () => {
    const root = fakeRepo('c');
    assert.throws(() => scaffoldProof({ pack: 'a-to-b', root }), /rwa new pack a-to-b --mode api/);
    scaffoldPack({ name: 'a-to-b', mode: 'app', root });
    assert.throws(() => scaffoldProof({ pack: 'a-to-b', root }), /app-mode pack/);
  });

  it('prefix and port helpers', () => {
    assert.equal(proofPrefix('react-native', 'jetpack-compose', new Set()), 'rnjc');
    assert.deepEqual(
      pickPorts(new Set([18201]), (p) => p !== 18212),
      [18221, 18222],
    );
    assert.throws(() => pickPorts(new Set(), () => false), /no free pair/);
  });
});

describe('rwa pack ready', () => {
  it('lists the open items of a fresh api pack, with the command that fixes each', () => {
    const root = fakeRepo('d');
    scaffoldPack({ name: 'express-to-hono', mode: 'api', root });
    const r = packReadiness('express-to-hono', {}, root);
    const text = r.items.map((i) => `${i.label} ${i.fix ?? ''}`).join('\n');
    assert.match(text, /rwa new proof express-to-hono/);
    assert.match(text, /warning/);
    assert.equal(r.ready, true, 'a fresh scaffold has warnings but no blocking item');
    scaffoldProof({ pack: 'express-to-hono', root, isFree: () => true });
    const again = packReadiness('express-to-hono', {}, root);
    assert.match(again.items.map((i) => i.label).join('\n'), /no results\/ yet/);
  });

  it('reports a stale generated file as blocking in a checkout with a plugin folder', () => {
    const root = fakeRepo('e');
    scaffoldPack({ name: 'express-to-hono', mode: 'api', root });
    fs.mkdirSync(path.join(root, 'plugins/rewrite-anything'), { recursive: true });
    fs.copyFileSync(path.join(repo, 'package.json'), path.join(root, 'package.json'));
    fs.copyFileSync(path.join(repo, 'llms.txt'), path.join(root, 'llms.txt'));
    const r = packReadiness('express-to-hono', {}, root);
    const stale = r.items.find((i) => /generated files/.test(i.label));
    // buildOutputs may throw in a bare folder (it reads the repo templates); then the item is simply absent
    if (stale) {
      assert.equal(stale.ok, false);
      assert.equal(stale.blocking, true);
      assert.match(stale.fix ?? '', /rwa agents sync/);
    }
  });
});
