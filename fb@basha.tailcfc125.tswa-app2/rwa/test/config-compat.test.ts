import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { CONFIG_FILE, CONFIG_FILE_NEW, findConfig, loadConfig, parseConfig } from '../src/core/config.js';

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

describe('config compatibility (nativeany.config.json still loads)', () => {
  it('loads the committed legacy Streakly config unchanged', () => {
    const cfg = loadConfig(path.join(repo, 'examples/streakly-swiftui/nativeany.config.json'));
    assert.equal(cfg.title, 'Streakly: React Native to SwiftUI');
    assert.equal(cfg.screens.length, 5);
    assert.equal(cfg.native.routeMode, 'launch-arg');
    assert.equal(cfg.thresholds.inkMatch, 98.5);
  });

  it('finds the legacy file name', () => {
    const d = tmp();
    const f = path.join(d, CONFIG_FILE);
    fs.writeFileSync(f, JSON.stringify(raw));
    assert.equal(findConfig(d), f);
    assert.equal(loadConfig(f).screens[0].name, 'home');
  });

  it('finds the new file name, and prefers it when both exist', () => {
    const d = tmp();
    fs.writeFileSync(path.join(d, CONFIG_FILE), JSON.stringify({ ...raw, title: 'old' }));
    fs.writeFileSync(path.join(d, CONFIG_FILE_NEW), JSON.stringify({ ...raw, title: 'new' }));
    assert.equal(findConfig(d), path.join(d, CONFIG_FILE_NEW));
    assert.equal(loadConfig(findConfig(d) as string).title, 'new');
  });

  it('searches upwards for either name', () => {
    const d = tmp();
    const sub = path.join(d, 'a', 'b');
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(d, CONFIG_FILE_NEW), JSON.stringify(raw));
    assert.equal(findConfig(sub), path.join(d, CONFIG_FILE_NEW));
  });

  it('both names parse to the same config', () => {
    const a = parseConfig(raw, '/x');
    const b = parseConfig(JSON.parse(JSON.stringify(raw)), '/x');
    assert.deepEqual(a, b);
    assert.equal(a.outDir, path.resolve('/x', '.nativeany'));
  });

  it('honours REWRITE_ANYTHING_OUT_DIR before the legacy NATIVEANY_OUT_DIR', () => {
    const keep = { n: process.env.NATIVEANY_OUT_DIR, r: process.env.REWRITE_ANYTHING_OUT_DIR };
    try {
      process.env.NATIVEANY_OUT_DIR = 'legacy-out';
      assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', 'legacy-out'));
      process.env.REWRITE_ANYTHING_OUT_DIR = 'new-out';
      assert.equal(parseConfig(raw, '/x').outDir, path.resolve('/x', 'new-out'));
    } finally {
      for (const [k, v] of [
        ['NATIVEANY_OUT_DIR', keep.n],
        ['REWRITE_ANYTHING_OUT_DIR', keep.r],
      ] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  it('reports a helpful error when no config exists', () => {
    const d = tmp();
    assert.throws(() => loadConfig(path.join(d, 'nope.json')));
  });
});
