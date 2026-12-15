import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { lookupModule } from '../src/modes/app/profiles/rn-expo/inventory/modules.js';
import { renderMarkdown } from '../src/modes/app/profiles/rn-expo/inventory/render.js';
import {
  flattenLinking,
  parseImports,
  parseJsonLoose,
  parseLiteral,
  queryParamsOf,
  scanProject,
  screenSlug,
  starterConfig,
} from '../src/modes/app/profiles/rn-expo/inventory/scan.js';

// Compiled tests run from dist/test, fixtures stay in the source tree.
const fixture = (name: string) => path.resolve(import.meta.dirname, '../../test/fixtures', name);

test('expo-router: routes, conventions and skipped files', () => {
  const inv = scanProject(fixture('expo-router-app'));
  assert.equal(inv.framework, 'expo-router');
  assert.equal(inv.routesDir, 'src/app');
  assert.equal(inv.expoSdk, '58.0.1');
  assert.equal(inv.bundleId, 'dev.example.fixture');
  assert.deepEqual(inv.schemes, ['fixturehabits', 'fixturealt']);
  assert.deepEqual(
    inv.routes.map((r) => r.route),
    ['/', '/[...rest]', '/habit/[id]', '/settings', '/stats'],
  );
  // layouts are not routes; +api and +not-found are never listed as routes
  assert.equal(inv.layouts.length, 2);
  assert.ok(inv.notes.some((n) => n.includes('hello+api') && n.includes('skipped')));
  assert.ok(inv.notes.some((n) => n.includes('+not-found')));
  assert.ok(inv.notes.some((n) => n.includes('about.web.tsx')));

  const stats = inv.routes.find((r) => r.route === '/stats');
  assert.equal(stats?.group, '(tabs)');
  assert.equal(stats?.layout, 'src/app/(tabs)/_layout.tsx');
  const settings = inv.routes.find((r) => r.route === '/settings');
  assert.equal(settings?.layout, 'src/app/_layout.tsx');
  assert.equal(settings?.needsFixture, false);
  assert.deepEqual(settings?.components, ['src/components/row.tsx']);
  assert.deepEqual(settings?.rnCore, ['Switch', 'TextInput']);
});

test('expo-router: dynamic routes and example urls', () => {
  const inv = scanProject(fixture('expo-router-app'));
  const habit = inv.routes.find((r) => r.route === '/habit/[id]');
  assert.deepEqual(habit?.dynamic, ['id']);
  assert.equal(habit?.needsFixture, true);
  assert.equal(habit?.exampleUrl, 'fixturehabits://habit/<id>');
  const rest = inv.routes.find((r) => r.route === '/[...rest]');
  assert.deepEqual(rest?.dynamic, ['rest']);
  assert.equal(inv.routes.find((r) => r.route === '/')?.exampleUrl, 'fixturehabits://');
});

test('expo-router: follows re-exports through alias, index files and extensions', () => {
  const inv = scanProject(fixture('expo-router-app'));
  const habit = inv.routes.find((r) => r.route === '/habit/[id]');
  assert.ok(habit);
  assert.deepEqual(habit.components, [
    'src/components/habit-detail/chart.jsx',
    'src/components/habit-detail/index.tsx',
    'src/lib/db.js',
  ]);
  assert.ok(habit.packages.includes('react-native-reanimated'));
  assert.ok(habit.packages.includes('react-native-gesture-handler'));
  assert.ok(habit.packages.includes('react-native-svg'));
  assert.ok(habit.packages.includes('expo-sqlite'));
  assert.ok(!habit.packages.includes('react-native'));
  assert.ok(habit.rnCore.includes('ScrollView'));
  assert.ok(habit.lines > 10);
  // The one-line route file alone would score 2 at most; the reached code is what counts.
  assert.ok(habit.difficulty >= 3);
  assert.ok(habit.difficultyReasons.some((r) => r.includes('charts')));
  assert.ok(habit.difficultyReasons.some((r) => r.includes('gestures')));
  const home = inv.routes.find((r) => r.route === '/');
  assert.ok((home?.difficulty ?? 9) < habit.difficulty);
});

test('modules, port order and warnings', () => {
  const inv = scanProject(fixture('expo-router-app'));
  const sqlite = inv.modules.find((m) => m.package === 'expo-sqlite');
  assert.equal(sqlite?.status, 'mapped');
  assert.deepEqual(sqlite?.usedBy, ['/habit/[id]']);
  assert.equal(inv.modules.find((m) => m.package === 'expo-glass-effect')?.swiftui, '.glassEffect()');
  assert.deepEqual(inv.modules.find((m) => m.package === 'expo-glass-effect')?.usedBy, []);
  assert.equal(inv.modules.find((m) => m.package === 'expo-dev-client')?.effort, 'drop');
  assert.equal(
    inv.modules.find((m) => m.package === 'typescript'),
    undefined,
  ); // dev dependency
  assert.equal(inv.modules.find((m) => m.package === 'some-unknown-lib')?.status, 'js-only');

  // static first, then list, dynamic screens last
  assert.equal(inv.portOrder[0].route, '/');
  assert.equal(inv.portOrder.at(-1)?.stage, 'detail');
  assert.ok(inv.portOrder.every((s) => s.reason.length > 0));
  assert.equal(inv.portOrder.find((s) => s.route === '/stats')?.stage, 'list');
  assert.equal(inv.portOrder.find((s) => s.route === '/settings')?.stage, 'form');

  const w = inv.warnings.join('\n');
  assert.match(w, /seed fixture/);
  assert.match(w, /Release/);
  assert.match(w, /custom fonts/);
  assert.doesNotMatch(w, /no URL scheme/);
});

test('react-navigation: screens, linking paths and Info.plist scheme', () => {
  const inv = scanProject(fixture('react-navigation-app'));
  assert.equal(inv.framework, 'react-navigation');
  assert.deepEqual(inv.navigators, ['native-stack']);
  assert.deepEqual(inv.schemes, ['demoapp']);
  assert.equal(inv.bundleId, 'com.example.demo');
  assert.deepEqual(
    inv.routes.map((r) => [r.screenName, r.route]),
    [
      ['Home', '/'],
      ['Profile', '/user/:id'],
    ],
  );
  const profile = inv.routes.find((r) => r.screenName === 'Profile');
  assert.equal(profile?.file, 'src/screens/Profile.tsx');
  assert.deepEqual(profile?.dynamic, ['id']);
  assert.equal(profile?.exampleUrl, 'demoapp://user/<id>');
  assert.ok(profile?.packages.includes('react-native-mmkv'));
  assert.equal(inv.routes.find((r) => r.screenName === 'Home')?.file, 'src/screens/Home.tsx');
  assert.equal(
    inv.modules.find((m) => m.package === 'react-native-mmkv')?.swiftui,
    'UserDefaults / @AppStorage',
  );
});

test('no scheme warns about Maestro', () => {
  const inv = scanProject(fixture('react-navigation-app'));
  assert.ok(!inv.warnings.some((w) => /no URL scheme/.test(w)));
  const bare = scanProject(path.resolve(import.meta.dirname, '../../test/fixtures'));
  assert.equal(bare.framework, 'unknown');
  assert.match(bare.warnings.join('\n'), /no URL scheme/);
});

test('starterConfig', () => {
  const dir = fixture('expo-router-app');
  const inv = scanProject(dir);
  const cfg = starterConfig(inv, dir, path.dirname(dir)) as {
    original: { bundleId: string; scheme: string; project: string; app: string };
    native: { bundleId: string; app: string; routeMode: string };
    screens: { name: string; route: string; note?: string }[];
    flats: string;
  };
  assert.equal(cfg.original.bundleId, 'dev.example.fixture');
  assert.equal(cfg.original.scheme, 'fixturehabits');
  assert.equal(cfg.original.project, 'expo-router-app');
  assert.match(cfg.original.app, /^<TODO/);
  assert.equal(cfg.native.bundleId, 'dev.example.fixture.native');
  assert.equal(cfg.native.app, 'build/FixtureHabitsNative.app');
  assert.equal(cfg.native.routeMode, 'launch-arg');
  assert.equal(cfg.flats, 'auto');
  assert.equal(cfg.screens.find((s) => s.route === '/')?.name, 'home');
  const habit = cfg.screens.find((s) => s.name === 'habit');
  assert.equal(habit?.route, '/habit/REPLACE_ID');
  assert.match(habit?.note ?? '', /seed/);
  assert.equal(new Set(cfg.screens.map((s) => s.name)).size, cfg.screens.length);
});

test('renderMarkdown has every section', () => {
  const md = renderMarkdown(scanProject(fixture('expo-router-app')));
  for (const h of [
    '## Routes',
    '## Deep links',
    '## Native modules',
    '## Suggested port order',
    '## Warnings',
  ])
    assert.ok(md.includes(h), h);
  assert.ok(md.includes('`/habit/[id]`'));
  assert.ok(md.includes('fixturehabits://habit/<id>'));
  assert.ok(md.includes('.glassEffect()'));
});

test('helpers: loose json, imports, literals, slugs, module table', () => {
  assert.deepEqual(parseJsonLoose('{ /* c */ "a": ["@/*",], // x\n }'), { a: ['@/*'] });
  const refs = parseImports(`
    import type { T } from './types';
    import A, { B } from "./a";
    import './side';
    export * from './re';
    export { x as default } from '@/x';
    // import nope from './nope';
    const l = () => import('./lazy');
    const r = require('pkg/sub');
  `);
  assert.deepEqual(
    refs.map((r) => r.spec),
    ['./a', './side', './re', '@/x', './lazy', 'pkg/sub'],
  );
  const lit = parseLiteral(
    "{ Home: '', Tabs: { path: 't', screens: { Feed: 'feed/:id', f: (x) => { return 1 } } } }",
    0,
  );
  assert.deepEqual(flattenLinking(lit.value), { Home: '', Tabs: 't', Feed: 't/feed/:id' });
  assert.equal(screenSlug('/'), 'home');
  assert.equal(screenSlug('/habit/[id]'), 'habit');
  assert.equal(screenSlug('/[id]'), 'id');
  assert.equal(lookupModule('@react-native-firebase/auth')?.swiftui, 'Firebase iOS SDK (SPM)');
  assert.equal(lookupModule('@react-navigation/elements')?.effort, 'medium');
  assert.equal(lookupModule('expo-sqlite/kv-store')?.swiftui.includes('SwiftData'), true);
  assert.equal(lookupModule('expo-widgets')?.effort, 'hard');
  assert.equal(lookupModule('expo-network')?.effort, 'easy');
  assert.equal(lookupModule('expo-speech')?.effort, 'easy');
  assert.equal(lookupModule('react-native-track-player')?.effort, 'hard');
  assert.equal(lookupModule('@notifee/react-native')?.effort, 'medium');
  assert.equal(lookupModule('left-pad'), undefined);
});

test('expo-router: query parameters read through useLocalSearchParams', () => {
  assert.deepEqual(queryParamsOf('const params = useLocalSearchParams<{ id?: string; mode: string }>();'), [
    'id?',
    'mode',
  ]);
  assert.deepEqual(queryParamsOf('const { id, tab } = useLocalSearchParams();'), ['id', 'tab']);
  assert.deepEqual(queryParamsOf('const router = useRouter();'), []);
});
