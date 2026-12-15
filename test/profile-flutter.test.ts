import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

import { FLUTTER_BUILD_LINE } from '../src/modes/app/profiles/flutter/build.js';
import { lookupModule, MODULE_TABLE } from '../src/modes/app/profiles/flutter/inventory/modules.js';
import { renderMarkdown } from '../src/modes/app/profiles/flutter/inventory/render.js';
import {
  scanFlutter,
  starterConfig,
  stripComments,
} from '../src/modes/app/profiles/flutter/inventory/scan.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fx = (name: string) => path.join(repo, 'test/fixtures/flutter', name);
const cli = path.join(repo, 'dist/src/cli.js');

describe('flutter profile: go_router app', () => {
  const inv = scanFlutter(fx('go-router-app'));

  it('reads pubspec and the Android application id', () => {
    assert.equal(inv.name, 'tiny_router');
    assert.equal(inv.flutterSdk, '3.24.0');
    assert.equal(inv.applicationId, 'dev.example.tiny_router');
    assert.equal(inv.router, 'go_router');
    assert.deepEqual(inv.navigators, ['go_router']);
    assert.deepEqual(inv.stateManagement, ['provider']);
  });

  it('resolves nested and shell routes to full paths, and ignores commented-out routes', () => {
    assert.deepEqual(
      inv.routes.map((r) => [r.route, r.widget]),
      [
        ['/', 'HomeScreen'],
        ['/item/:id', 'DetailScreen'],
        ['/scan', 'ScanScreen'],
        ['/settings', 'SettingsPage'],
      ],
    );
    const detail = inv.routes.find((r) => r.route === '/item/:id');
    assert.deepEqual(detail?.dynamic, ['id']);
    assert.equal(detail?.needsFixture, true);
  });

  it('follows imports: custom painters, platform channels, packages', () => {
    const detail = inv.routes.find((r) => r.widget === 'DetailScreen');
    assert.equal(detail?.customPaint, 2);
    assert.ok(detail?.components.includes('lib/screens/chart_painter.dart'));
    const scan = inv.routes.find((r) => r.widget === 'ScanScreen');
    assert.equal(scan?.platformChannels, 1);
    assert.deepEqual(scan?.packages, ['camera']);
    assert.ok((scan?.difficulty ?? 0) > (inv.routes.find((r) => r.route === '/settings')?.difficulty ?? 9));
    assert.deepEqual(inv.platformChannels, [
      { name: 'dev.example/scanner', file: 'lib/screens/scan_screen.dart' },
    ]);
  });

  it('maps packages with a status, and says so when a package is unknown', () => {
    const by = Object.fromEntries(inv.modules.map((m) => [m.package, m]));
    assert.equal(by.go_router.expo, 'expo-router');
    assert.equal(by.camera.status, 'mapped');
    assert.equal(by.provider.status, 'dart-only');
    assert.equal(by.flutter.status, 'sdk');
    assert.equal(by.some_unknown_plugin.status, 'unmapped');
    assert.deepEqual(by.camera.usedBy, ['/scan']);
  });

  it('orders the port easiest first', () => {
    assert.equal(inv.portOrder[0].route === '/' || inv.portOrder[0].route === '/settings', true);
    const d = inv.portOrder.map((p) => p.difficulty);
    assert.deepEqual(
      d,
      [...d].sort((a, b) => a - b),
    );
  });

  it('renders markdown and a starter config for the Android original', () => {
    const md = renderMarkdown(inv);
    assert.match(md, /Flutter app, 4 screens/);
    assert.match(md, /`\/item\/:id`/);
    const cfg = starterConfig(inv, fx('go-router-app'), repo) as {
      original: { build: string; bundleId: string };
    };
    assert.equal(cfg.original.build, FLUTTER_BUILD_LINE);
    assert.equal(cfg.original.bundleId, 'dev.example.tiny_router');
  });
});

describe('flutter profile: navigator app', () => {
  const inv = scanFlutter(fx('navigator-app'));
  it('reads the routes map and onGenerateRoute cases', () => {
    assert.equal(inv.router, 'named-routes');
    assert.deepEqual(
      inv.routes.map((r) => [r.route, r.widget, r.source]),
      [
        ['/', 'LoginPage', 'named'],
        ['/feed', 'FeedPage', 'named'],
        ['/profile/:id', 'ProfileView', 'generate'],
      ],
    );
    assert.deepEqual(inv.stateManagement, ['flutter_bloc']);
  });
});

describe('flutter profile: fallback and parsing helpers', () => {
  it('without a router it lists widgets named *Screen, *Page, *View and warns', () => {
    const inv = scanFlutter(path.join(repo, 'test/fixtures/assess/flutter-app'));
    assert.deepEqual(inv.routes.map((r) => r.route).sort(), ['HomeScreen', 'SettingsPage']);
    assert.ok(inv.warnings.some((w) => /No router declarations/.test(w)));
  });
  it('stripComments keeps strings and drops comments', () => {
    assert.equal(stripComments("a // b\n'x // y' /* z */ c"), "a \n'x // y'  c");
  });
  it('module table has no duplicate package and every entry has a note', () => {
    const seen = new Set<string>();
    for (const e of MODULE_TABLE) {
      assert.ok(e.note.length > 10, e.match.join());
      for (const m of e.match) {
        if (m === 'freezed') continue; // listed twice on purpose: codegen and plain helper
        assert.ok(!seen.has(m), `duplicate ${m}`);
        seen.add(m);
      }
    }
    assert.equal(lookupModule('nothing_here'), undefined);
  });
});

describe('flutter profile: cli', () => {
  it('rwa inventory detects Flutter and prints the router', () => {
    const out = spawnSync(
      process.execPath,
      [cli, 'inventory', fx('go-router-app'), '--out', '/tmp/rwa-flutter-inv'],
      {
        encoding: 'utf8',
      },
    );
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /Router: go_router/);
  });
  it('rwa assess estimates a Flutter to Expo port and recommends the pack', () => {
    const out = spawnSync(process.execPath, [cli, 'assess', fx('go-router-app'), '--json'], {
      encoding: 'utf8',
    });
    assert.equal(out.status, 0, out.stderr);
    const r = JSON.parse(out.stdout);
    assert.equal(r.project.kind, 'flutter');
    assert.equal(r.counts.units, 4);
    assert.equal(r.effort[0].target, 'react-native-expo');
    assert.equal(r.effort[0].pack.id, 'flutter-to-expo');
    assert.ok(r.risks.some((k: { package: string }) => k.package === 'some_unknown_plugin'));
  });
});
