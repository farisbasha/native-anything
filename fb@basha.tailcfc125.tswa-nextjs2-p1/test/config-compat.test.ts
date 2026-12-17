import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { CONFIG_FILE, findConfig, loadConfig, parseConfig } from '../src/core/config.js';
import {
  defaultWorkDir,
  envVar,
  LEGACY_CONFIG_FILE,
  LEGACY_ROUTE_KEY,
  LEGACY_WORK_DIR,
  routeKeys,
  withLegacyEnv,
} from '../src/core/legacy-names.js';

const repo = path.resolve(import.meta.dirname, '../..');
const raw = {
  title: 'T',
  original: { bundleId: 'a.b', scheme: 's' },
  native: { bundleId: 'a.b.n', app: 'build/N.app' },
  screens: [{ name: 'home', route: '/' }],
};

function tmp(): string {
  return fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'rwa-cfg-'));
}

function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const keep = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  try {
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fn();
  } finally {
    for (const [k, v] of Object.entries(keep)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const legacyEnv = (name: string) =>
  Object.keys(withLegacyEnv({ [`RWA_${name}`]: 'x' })).find((k) => !k.startsWith('RWA_')) as string;

describe('config and pre-rename compatibility', () => {
  it('loads the committed Streakly config', () => {
    const cfg = loadConfig(path.join(repo, 'examples/streakly-swiftui', CONFIG_FILE));
    assert.equal(cfg.title, 'Streakly: React Native to SwiftUI');
    assert.equal(cfg.screens.length, 5);
    assert.equal(cfg.native.routeMode, 'launch-arg');
    assert.equal(cfg.thresholds.inkMatch, 98.5);
  });

  it('still finds a config file with the pre-rename name', () => {
    const d = tmp();
    const f = path.join(d, LEGACY_CONFIG_FILE);
    fs.writeFileSync(f, JSON.stringify(raw));
    assert.equal(findConfig(d), f);
    assert.equal(loadConfig(f).screens[0].name, 'home');
  });

  it('prefers rewrite-anything.config.json when both exist', () => {
    const d = tmp();
    fs.writeFileSync(path.join(d, LEGACY_CONFIG_FILE), JSON.stringify({ ...raw, title: 'old' }));
    fs.writeFileSync(path.join(d, CONFIG_FILE), JSON.stringify({ ...raw, title: 'new' }));
    assert.equal(findConfig(d), path.join(d, CONFIG_FILE));
    assert.equal(loadConfig(findConfig(d) as string).title, 'new');
  });

  it('searches upwards', () => {
    const d = tmp();
    const sub = path.join(d, 'a', 'b');
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(d, CONFIG_FILE), JSON.stringify(raw));
    assert.equal(findConfig(sub), path.join(d, CONFIG_FILE));
  });

  it('the work folder is .rewrite-anything, or the pre-rename folder when only it holds app-mode results', () => {
    withEnv(
      { RWA_OUT_DIR: undefined, REWRITE_ANYTHING_OUT_DIR: undefined, [legacyEnv('OUT_DIR')]: undefined },
      () => {
        assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', '.rewrite-anything'));
        const d = tmp();
        fs.mkdirSync(path.join(d, '.rewrite-anything', 'packs'), { recursive: true });
        assert.equal(defaultWorkDir(d), path.join(d, '.rewrite-anything'));
        fs.mkdirSync(path.join(d, LEGACY_WORK_DIR, 'runs'), { recursive: true });
        assert.equal(defaultWorkDir(d), path.join(d, LEGACY_WORK_DIR));
        fs.mkdirSync(path.join(d, '.rewrite-anything', 'ref'), { recursive: true });
        assert.equal(defaultWorkDir(d), path.join(d, '.rewrite-anything'));
      },
    );
  });

  it('out dir: RWA_OUT_DIR, then REWRITE_ANYTHING_OUT_DIR, then the pre-rename variable', () => {
    const old = legacyEnv('OUT_DIR');
    withEnv({ RWA_OUT_DIR: undefined, REWRITE_ANYTHING_OUT_DIR: undefined, [old]: 'legacy-out' }, () => {
      assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', 'legacy-out'));
      process.env.REWRITE_ANYTHING_OUT_DIR = 'long-out';
      assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', 'long-out'));
      process.env.RWA_OUT_DIR = 'new-out';
      assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', 'new-out'));
    });
  });

  it('env: RWA_ wins, the pre-rename prefix is read; seed env gets both prefixes', () => {
    const old = legacyEnv('BUILD_LOCK');
    assert.equal(envVar('BUILD_LOCK', { [old]: '/l' }), '/l');
    assert.equal(envVar('BUILD_LOCK', { [old]: '/l', RWA_BUILD_LOCK: '/n' }), '/n');
    assert.equal(envVar('BUILD_LOCK', {}), undefined);
    const e = withLegacyEnv({ RWA_UDID: 'u', PATH: '/bin' });
    assert.equal(e.RWA_UDID, 'u');
    assert.equal(e[legacyEnv('UDID')], 'u');
    assert.equal(Object.keys(e).length, 3);
  });

  it('route keys: RwaRoute first, then the pre-rename key', () => {
    assert.deepEqual(routeKeys(), ['RwaRoute', LEGACY_ROUTE_KEY]);
    assert.notEqual(LEGACY_ROUTE_KEY, 'RwaRoute');
  });

  it('error messages name only the current config file', () => {
    const d = tmp();
    assert.throws(() => loadConfig(path.join(d, 'nope.json')));
    assert.throws(
      () => parseConfig({}, d),
      (e: Error) => e.message.includes(CONFIG_FILE) && !e.message.includes(LEGACY_CONFIG_FILE),
    );
  });
});
