import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { initAuto } from '../../src/agents/auto.js';
import { loadConfig, parseConfig } from '../../src/core/config.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { buildPlan, packSources } from '../../src/core/detect/plan.js';
import { DETECTORS } from '../../src/core/detect/registry.js';
import { schemaFacts } from '../../src/core/detect/tables.js';
import type { Stack } from '../../src/core/detect/types.js';
import { LEGACY_NAME_RE } from '../../src/core/legacy-names.js';
import { loadPackIndex } from '../../src/core/packs/catalog.js';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { start, stop, waitReady } from '../../src/modes/api/replay/lifecycle.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = (name: string) => path.join(repo, 'test/fixtures/detect', name);
const cli = path.join(repo, 'dist/src/cli.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-auto-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const copy = (name: string) => {
  const d = fs.mkdtempSync(path.join(tmp, `${name}-`));
  fs.cpSync(fx(name), d, { recursive: true });
  return d;
};
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

describe('plan', () => {
  it('every pack in packs/ is reachable from some detector', () => {
    const ids = new Set(DETECTORS.list().map((d) => d.frameworkId));
    const fake = (frameworkId: string, features: string[] = []) =>
      ({ frameworkId, features }) as unknown as Stack;
    const reachable = new Set(
      [...ids].flatMap((id) => packSources(fake(id, ['api-routes', 'create-react-app']))),
    );
    for (const p of loadPackIndex())
      assert.ok(
        reachable.has(p.from.framework),
        `pack ${p.id} starts from "${p.from.framework}", which no detector reaches`,
      );
  });

  it('only a React app built with react-scripts is offered the cra pack', () => {
    const fake = (frameworkId: string, features: string[]) => ({ frameworkId, features }) as unknown as Stack;
    assert.ok(packSources(fake('react-web', ['create-react-app'])).includes('cra'));
    assert.ok(!packSources(fake('react-web', ['vite'])).includes('cra'));
  });

  it('a Next.js app with API routes gets app, web and api targets with packs and exact commands', () => {
    const plan = buildPlan(detectStacks(fx('nextjs')));
    const s = plan.stacks[0];
    const byPack = Object.fromEntries(s.targets.filter((t) => t.pack).map((t) => [t.pack?.id, t.mode]));
    assert.equal(byPack['nextjs-to-expo'], 'web');
    assert.equal(byPack['nextjs-api-to-express'], 'api');
    assert.equal(byPack['nextjs-api-to-hono'], 'api');
    assert.match(s.next[0], /^rwa init --auto --to /);
  });

  it('libraries get no target; --to filters; an unknown --to is a note', () => {
    assert.deepEqual(buildPlan(detectStacks(fx('react-library'))).stacks[0].targets, []);
    const p = buildPlan(detectStacks(fx('flask')), { to: 'fastapi' }).stacks[0];
    assert.equal(p.next[0], 'rwa init --auto --to fastapi');
    assert.equal(p.targets.find((t) => t.to === 'fastapi')?.pack?.id, 'flask-to-fastapi');
    const q = buildPlan(detectStacks(fx('flask')), { to: 'swiftui' }).stacks[0];
    assert.match(q.notes.join(' '), /--to swiftui is not a target/);
  });

  it('a scanned folder other than the current one starts the commands with cd', () => {
    const p = buildPlan(detectStacks(fx('flask')), { to: 'fastapi', root: 'path/to/my repo' }).stacks[0];
    assert.deepEqual(p.next.slice(0, 2), ["cd 'path/to/my repo'", 'rwa init --auto --to fastapi']);
    const r = spawnSync(process.execPath, [cli, 'detect', path.relative(repo, fx('flask')), '--json'], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(JSON.parse(r.stdout).plan.stacks[0].next[0], `cd ${path.relative(repo, fx('flask'))}`);
  });

  it('monorepo: one plan per app, commands carry the folder', () => {
    const plan = buildPlan(detectStacks(fx('monorepo-turbo')));
    assert.equal(
      plan.stacks.find((s) => s.dir === 'apps/mobile')?.next[0],
      'rwa init --auto apps/mobile --to swiftui',
    );
    assert.match(plan.next[0], /3 projects can be rewritten/);
  });
});

describe('schema facts (tables, seeds)', () => {
  it('reads tables from migrations, Prisma, Rails and Django models', () => {
    const d = copy('laravel');
    fs.mkdirSync(path.join(d, 'database/migrations'), { recursive: true });
    fs.mkdirSync(path.join(d, 'database/seeders'), { recursive: true });
    fs.writeFileSync(path.join(d, 'database/migrations/x.php'), "Schema::create('posts', fn () => 1);\n");
    fs.writeFileSync(path.join(d, 'database/seeders/DatabaseSeeder.php'), '<?php\n');
    const s = detectStacks(d).stacks[0];
    assert.deepEqual(schemaFacts(d, s).tables, ['posts']);
    assert.equal(schemaFacts(d, s).seed, 'php artisan db:seed --force');
    const n = copy('nextjs');
    fs.appendFileSync(
      path.join(n, 'prisma/schema.prisma'),
      'model User {\n  id Int @id\n}\nmodel Post {\n  id Int @id\n  @@map("posts")\n}\n',
    );
    assert.deepEqual(schemaFacts(n, detectStacks(n).stacks[0]).tables, ['User', 'posts']);
    const dj = copy('django');
    fs.writeFileSync(path.join(dj, 'mysite/models.py'), 'class Article(models.Model):\n    pass\n');
    assert.deepEqual(schemaFacts(dj, detectStacks(dj).stacks[0]).tables, ['mysite_article']);
  });
});

describe('rwa init --auto', () => {
  it('api mode: a config that loads, a database skeleton from env names only, the matched pack, AGENTS.md', () => {
    const d = copy('laravel');
    fs.mkdirSync(path.join(d, 'database/migrations'), { recursive: true });
    fs.writeFileSync(path.join(d, 'database/migrations/x.php'), "Schema::create('users', fn () => 1);\n");
    fs.writeFileSync(path.join(d, '.env'), 'DB_PASSWORD=hunter2-secret\n');
    const r = initAuto({ root: d });
    assert.equal(r.mode, 'api');
    assert.equal(r.target?.pack?.id, 'laravel-to-express');
    const raw = readJson(path.join(d, 'rewrite-anything.config.json'));
    const cfg = parseApiConfig(raw.api, d, {});
    assert.equal(cfg.old.baseUrl, 'http://127.0.0.1:8000');
    assert.equal(cfg.new.baseUrl, 'http://127.0.0.1:8001');
    assert.equal(cfg.old.reset, 'php artisan migrate:fresh --seed');
    assert.ok(
      r.hints.some((h) => /ERASES the database/.test(h)),
      'the reset warning is shown',
    );
    const plan = spawnSync(
      process.execPath,
      [cli, 'prove', 'api', '--plan', '--config', 'rewrite-anything.config.json'],
      {
        cwd: d,
        encoding: 'utf8',
      },
    );
    assert.equal(plan.status, 0, `rwa prove api --plan on the generated config: ${plan.stderr}`);
    assert.deepEqual(Object.keys(cfg.db?.logical ?? {}), ['users']);
    assert.equal(cfg.db?.old.connection.kind, 'mysql');
    const text = fs.readFileSync(path.join(d, 'rewrite-anything.config.json'), 'utf8');
    assert.doesNotMatch(text, /hunter2/);
    assert.match(text, /\$\{RWA_OLD_MYSQL_ARGS:-\}/);
    assert.deepEqual(r.agents, ['codex']);
    assert.ok(fs.existsSync(path.join(d, 'AGENTS.md')));
    const names = fs.readdirSync(d, { recursive: true }) as string[];
    assert.ok(!names.some((f) => LEGACY_NAME_RE.test(f)), 'the old name is never written');
    assert.doesNotMatch(fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8'), LEGACY_NAME_RE);
  });

  it('is idempotent, keeps a config the user edited, replaces it with --force; --dry-run writes nothing', () => {
    const d = copy('flask');
    const dry = initAuto({ root: d, dryRun: true });
    assert.equal(dry.actions[0].kind, 'created');
    assert.ok(!fs.existsSync(path.join(d, 'rewrite-anything.config.json')));
    initAuto({ root: d, to: 'fastapi' });
    const f = path.join(d, 'rewrite-anything.config.json');
    const first = fs.readFileSync(f, 'utf8');
    assert.equal(initAuto({ root: d, to: 'fastapi' }).actions[0].kind, 'unchanged');
    const j = JSON.parse(first);
    j.api.old.baseUrl = 'http://127.0.0.1:9999';
    fs.writeFileSync(f, JSON.stringify(j, null, 2));
    const kept = initAuto({ root: d, to: 'fastapi' });
    assert.equal(kept.actions[0].kind, 'skipped');
    assert.match(fs.readFileSync(f, 'utf8'), /9999/);
    assert.equal(initAuto({ root: d, to: 'fastapi', force: true }).actions[0].kind, 'updated');
    assert.equal(fs.readFileSync(f, 'utf8'), first);
  });

  it('app mode (Expo): a config that loads with screens from the router; uses the existing agent files', () => {
    const d = copy('expo');
    fs.writeFileSync(path.join(d, 'CLAUDE.md'), '# mine\n');
    const r = initAuto({ root: d, to: 'swiftui' });
    assert.equal(r.mode, 'app');
    assert.deepEqual(r.agents, ['claude']);
    const raw = readJson(path.join(d, 'rewrite-anything.config.json'));
    const cfg = parseConfig(raw, d);
    assert.ok(cfg.screens.length >= 2);
    assert.equal(cfg.outDir, path.join(d, '.rewrite-anything'));
    assert.equal(loadConfig(path.join(d, 'rewrite-anything.config.json')).title, raw.title);
    assert.match(fs.readFileSync(path.join(d, 'CLAUDE.md'), 'utf8'), /^# mine/);
  });

  it('web mode (Vue): a flow file and a config; a monorepo stack is chosen by folder', () => {
    const d = copy('vue');
    const r = initAuto({ root: d, to: 'react' });
    assert.equal(r.mode, 'web');
    assert.deepEqual(readJson(path.join(d, 'rewrite-anything.flow.json')).states, [{ name: 'home' }]);
    const m = copy('monorepo-compose');
    const rm = initAuto({ root: m, stack: 'api', to: 'express' });
    assert.equal(rm.stack?.dir, 'api');
    const cfg = readJson(path.join(m, 'rewrite-anything.config.json')).api;
    assert.match(cfg.old.start, /\(cd api && uvicorn main:app --port 8000\) < \/dev\/null/);
    assert.throws(() => initAuto({ root: m, stack: 'nope' }), /no project in nope/);
    assert.throws(() => initAuto({ root: m, stack: 'api', to: 'swiftui' }), /not a target/);
  });

  it('the generated start command returns, the server answers, stop ends it (real process)', {
    timeout: 60_000,
  }, async () => {
    const d = fs.mkdtempSync(path.join(tmp, 'live-'));
    const port = await new Promise<number>((res) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = (s.address() as net.AddressInfo).port;
        s.close(() => res(p));
      });
    });
    fs.writeFileSync(
      path.join(d, 'package.json'),
      JSON.stringify({ name: 'live', dependencies: { express: '*' }, scripts: { start: 'node server.js' } }),
    );
    // Detected as Express from package.json; the server itself needs no install.
    fs.writeFileSync(
      path.join(d, 'server.js'),
      `require('node:http').createServer((q, r) => r.end('ok')).listen(process.env.PORT || ${port});\n`,
    );
    const r = initAuto({ root: d, to: 'fastify' });
    assert.equal(r.stack?.framework, 'Express');
    const cfg = parseApiConfig(readJson(path.join(d, 'rewrite-anything.config.json')).api, d, {});
    assert.equal(cfg.old.baseUrl, `http://127.0.0.1:${port}`);
    cfg.old.ready = { path: '/', timeoutMs: 20_000 };
    try {
      await start(cfg, 'old');
      await waitReady(cfg.old, 'OLD');
    } finally {
      await stop(cfg, 'old');
    }
    const answers = () =>
      new Promise<boolean>((res) => {
        const c = net.connect(port, '127.0.0.1');
        c.on('connect', () => {
          c.destroy();
          res(true);
        });
        c.on('error', () => res(false));
      });
    assert.equal(await answers(), false, 'the server still runs after stop returned');
  });

  it('Next.js API routes become an OpenAPI corpus that rwa prove api --plan replays', () => {
    const d = copy('nextjs');
    const r = initAuto({ root: d, to: 'express' });
    assert.equal(r.mode, 'api');
    const raw = readJson(path.join(d, 'rewrite-anything.config.json'));
    assert.deepEqual(raw.api.corpus, [
      { kind: 'openapi', path: '.rewrite-anything/openapi.from-routes.json' },
    ]);
    const plan = spawnSync(
      process.execPath,
      [cli, 'prove', 'api', '--plan', '--json', '--config', 'rewrite-anything.config.json'],
      { cwd: d, encoding: 'utf8' },
    );
    assert.equal(plan.status, 0, plan.stderr);
    assert.equal(JSON.parse(plan.stdout).requests, 1, 'the one Next.js API route is the corpus');
  });

  it('web flows load through the real web flow reader (routes read from the router)', async () => {
    const { loadFlow } = await import('../../src/modes/app/drivers/web/flow.js');
    const d = copy('nextjs');
    fs.mkdirSync(path.join(d, 'app/about'), { recursive: true });
    fs.writeFileSync(path.join(d, 'app/about/page.tsx'), 'export default function A() { return null; }\n');
    const r = initAuto({ root: d, to: 'react' });
    assert.equal(r.mode, 'web');
    const flow = loadFlow(path.join(d, 'rewrite-anything.flow.json'));
    assert.deepEqual(
      flow.states.map((s) => s.name),
      ['home', 'about'],
    );
    const v = copy('vue');
    initAuto({ root: v, to: 'react' });
    assert.equal(loadFlow(path.join(v, 'rewrite-anything.flow.json')).states.length, 1);
  });

  it('monorepo: an api part and an app part share one config; a second api stack is refused', () => {
    const d = copy('monorepo-turbo');
    initAuto({ root: d, stack: 'apps/api', to: 'express' });
    const r = initAuto({ root: d, stack: 'apps/mobile', to: 'swiftui' });
    assert.equal(r.actions[0].kind, 'updated');
    const raw = readJson(path.join(d, 'rewrite-anything.config.json'));
    assert.deepEqual(
      raw._generated.parts.map((x: { stack: string; mode: string }) => `${x.stack}:${x.mode}`),
      ['apps/api:api', 'apps/mobile:app'],
    );
    assert.equal(parseApiConfig(raw.api, d, {}).old.name, 'nestjs');
    assert.ok(parseConfig(raw, d).screens.length >= 1);
    assert.equal(initAuto({ root: d, stack: 'apps/api', to: 'express' }).actions[0].kind, 'unchanged');
    fs.mkdirSync(path.join(d, 'apps/worker'));
    fs.writeFileSync(
      path.join(d, 'apps/worker/package.json'),
      JSON.stringify({ dependencies: { fastify: '5.0.0' } }),
    );
    const clash = initAuto({ root: d, stack: 'apps/worker', to: 'express' });
    assert.equal(clash.actions[0].kind, 'skipped');
    assert.match(clash.actions[0].note ?? '', /already set up for apps\/api/);
  });

  it('CLI: --json, and exit 1 with only agent files when nothing is found', () => {
    const d = copy('empty');
    const r = spawnSync(process.execPath, [cli, 'init', '--auto', '--dir', d, '--json'], {
      encoding: 'utf8',
    });
    assert.equal(r.status, 1);
    const j = JSON.parse(r.stdout);
    assert.equal(j.stack, undefined);
    assert.ok(fs.existsSync(path.join(d, 'AGENTS.md')));
    assert.ok(!fs.existsSync(path.join(d, 'rewrite-anything.config.json')));
  });
});
