import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { detectProject } from '../src/core/assess/detect.js';
import {
  cardModel,
  renderCard,
  renderMarkdown,
  renderSvg,
  wrap,
  xmlEscape,
} from '../src/core/assess/render.js';
import { assess } from '../src/modes/app/assess.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fx = (name: string) => path.join(repo, 'test/fixtures/assess', name);
const cli = path.join(repo, 'dist/src/cli.js');

describe('assess: detection', () => {
  const cases: [string, string, string | undefined][] = [
    ['expo-risky', 'expo', 'react-native-expo'],
    ['react-web', 'react-web', 'react-web'],
    ['next-app', 'next', 'nextjs'],
    ['laravel-app', 'laravel', 'laravel'],
    ['django-app', 'django', 'django'],
    ['express-app', 'express', 'express'],
    ['flutter-app', 'flutter', 'flutter'],
    ['unknown-app', 'unknown', undefined],
  ];
  for (const [dir, kind, id] of cases)
    it(`${dir} is ${kind}`, () => {
      const { detection } = detectProject(fx(dir));
      assert.equal(detection.kind, kind);
      assert.equal(detection.frameworkId, id);
    });

  it('finds the best project in a monorepo and lists the others', () => {
    const { detection, others } = detectProject(fx('monorepo'));
    assert.equal(detection.kind, 'expo');
    assert.equal(detection.dir, 'apps/mobile');
    assert.deepEqual(
      others.map((o) => o.kind),
      ['express'],
    );
  });

  it('reads versions from manifests', () => {
    assert.deepEqual(detectProject(fx('flutter-app')).detection.versions, ['Flutter 3.24.0']);
    assert.deepEqual(detectProject(fx('laravel-app')).detection.versions, ['Laravel 12.0']);
    assert.deepEqual(detectProject(fx('expo-risky')).detection.versions, [
      'Expo SDK 58',
      'React Native 0.88.1',
    ]);
  });
});

describe('assess: counts and estimates', () => {
  it('expo-router fixture: real inventory counts, effort for three targets, the gold pack', () => {
    const r = assess(path.join(repo, 'test/fixtures/expo-router-app'));
    assert.equal(r.counts.units, 5);
    assert.equal(r.counts.unit, 'screens');
    assert.equal(r.counts.approximate, false);
    assert.deepEqual(
      r.effort.map((e) => e.target),
      ['swiftui', 'jetpack-compose', 'flutter'],
    );
    assert.ok(r.effort[1].hoursHigh > r.effort[0].hoursHigh, 'compose costs more than swiftui');
    assert.deepEqual(r.effort[0].pack, { id: 'expo-to-swiftui', status: 'experimental' });
    assert.deepEqual(r.effort[1].pack, { id: 'expo-to-compose', status: 'experimental' });
    assert.deepEqual(r.effort[2].pack, { id: 'expo-to-flutter', status: 'experimental' });
    assert.deepEqual(
      r.packs.map((p) => [p.id, p.shipped]),
      [
        ['expo-to-compose', false],
        ['expo-to-flutter', false],
        ['expo-to-swiftui', false],
        // the detector reads bare and Expo React Native apps as one stack, so the bare-to-Expo pack is listed too
        ['react-native-to-expo', false],
      ],
    );
    assert.match(r.effortNote, /Rough hands-on hours/);
  });

  it('lists risky native modules with their SwiftUI equivalents and unmapped ones', () => {
    const r = assess(fx('expo-risky'));
    assert.equal(r.counts.units, 2);
    const byName = Object.fromEntries(r.risks.map((k) => [k.package, k]));
    assert.equal(byName['expo-camera'].effort, 'hard');
    assert.match(byName['expo-camera'].equivalent, /AVFoundation/);
    assert.equal(byName['expo-camera'].usedBy, 2);
    assert.equal(byName['react-native-mystery-widget'].effort, 'unmapped');
    assert.ok(byName['react-native-maps'] || byName['@shopify/react-native-skia']);
    assert.equal(r.risks[0].package, 'expo-camera', 'most used first');
  });

  it('react web: routes from react-router, web-only packages, Expo estimate', () => {
    const r = assess(fx('react-web'));
    assert.equal(r.counts.unit, 'routes');
    assert.equal(r.counts.units, 3);
    assert.equal(r.counts.approximate, false); // read from the router, not guessed
    assert.deepEqual(r.risks.map((k) => k.package).sort(), [
      'framer-motion',
      'react-router-dom',
      'tailwindcss',
    ]);
    assert.equal(r.effort[0].target, 'react-native-expo');
    assert.deepEqual(
      r.packs.map((p) => [p.id, p.status, p.shipped]),
      [
        ['react-vite-to-nextjs', 'experimental', false],
        ['react-web-to-expo', 'experimental', false],
      ],
    );
    assert.deepEqual(r.effort[0].pack, { id: 'react-web-to-expo', status: 'experimental' });
  });

  it('next: app router pages', () => {
    assert.equal(assess(fx('next-app')).counts.units, 2);
  });

  it('backends: detection plus pattern counts, no effort estimate; flutter: screens, packages and an Expo estimate', () => {
    const l = assess(fx('laravel-app'));
    assert.equal(l.counts.units, 3);
    assert.equal(l.counts.unit, 'endpoints');
    assert.deepEqual(l.effort, []);
    assert.deepEqual(
      l.counts.extra.map((e) => [e.label, e.count]),
      [
        ['controllers', 1],
        ['models', 1],
        ['migrations', 0],
      ],
    );
    assert.equal(assess(fx('django-app')).counts.units, 3);
    assert.equal(assess(fx('express-app')).counts.units, 3);
    const f = assess(fx('flutter-app'));
    assert.equal(f.counts.units, 2);
    assert.equal(f.counts.unit, 'screens');
    assert.equal(f.counts.dependencies, 2, 'http and provider; the SDK is not counted');
    assert.equal(f.effort[0].target, 'react-native-expo');
    assert.ok(f.notes.some((n) => n.includes('No router declarations')));
  });

  it('an unrecognised folder is reported, not guessed', () => {
    const r = assess(fx('unknown-app'));
    assert.equal(r.project.kind, 'unknown');
    assert.deepEqual(r.effort, []);
    assert.equal(r.counts.units, 0);
  });

  it('is fast on a mid-size app (5 s budget)', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-assess-'));
    try {
      fs.writeFileSync(
        path.join(tmp, 'package.json'),
        JSON.stringify({
          name: 'big',
          main: 'expo-router/entry',
          dependencies: { expo: '~58.0.1', 'expo-router': '~58.0.2', react: '19', 'react-native': '0.88.1' },
        }),
      );
      fs.mkdirSync(path.join(tmp, 'app'));
      fs.mkdirSync(path.join(tmp, 'components'));
      for (let i = 0; i < 60; i++) {
        fs.writeFileSync(
          path.join(tmp, `components/c${i}.tsx`),
          `import { View } from 'react-native';\nexport const C${i} = () => <View />;\n`,
        );
        fs.writeFileSync(
          path.join(tmp, `app/s${i}.tsx`),
          `import { View } from 'react-native';\nimport { C${i} } from '../components/c${i}';\nexport default function S() { return <View><C${i} /></View>; }\n`,
        );
      }
      const t = Date.now();
      const r = assess(tmp);
      assert.equal(r.counts.units, 60);
      assert.ok(Date.now() - t < 5000, `took ${Date.now() - t} ms`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects a path that is not a folder', () => {
    assert.throws(() => assess(path.join(repo, 'package.json')), /not a folder/);
  });
});

describe('assess: output', () => {
  it('terminal card: fixed width, every line the same length', () => {
    const card = renderCard(assess(fx('expo-risky')));
    const lines = card.trimEnd().split('\n');
    assert.ok(lines.length > 15);
    assert.ok(
      lines.every((l) => [...l].length === 72),
      lines.find((l) => [...l].length !== 72),
    );
    assert.match(card, /RISKY NATIVE MODULES/);
    assert.match(card, /expo-camera \[hard\] -> AVFoundation/);
    assert.match(card, /ROUGH EFFORT/);
  });

  it('wraps long words and bullets', () => {
    assert.deepEqual(wrap('aaaa bbbb cccc', 9), ['aaaa bbbb', '  cccc']);
    assert.ok(wrap('x'.repeat(30), 10).every((l) => [...l].length <= 10));
  });

  it('markdown has the headings and tables', () => {
    const md = renderMarkdown(assess(fx('expo-risky')));
    assert.match(md, /^# Portability card: expo-risky/);
    assert.match(md, /## Risky native modules/);
    assert.match(md, /\| Target \| Size \| Hours \(rough\) \| Pack \| Basis \|/);
  });

  it('JSON has a schema id and no absolute paths', () => {
    const r = assess(fx('expo-risky'));
    assert.equal(r.schema, 'rewrite-anything/assess@0');
    assert.ok(!JSON.stringify(r).includes(repo));
  });

  it('SVG is well-formed, deterministic, self-contained and escapes repo-controlled text', () => {
    const r = assess(fx('hostile'));
    assert.equal(r.project.name, 'hostile');
    const hostile = { ...r, project: { ...r.project, name: '</title><script>alert(1)</script>&"\'' } };
    const svg = renderSvg(hostile);
    assert.equal(svg, renderSvg(hostile));
    assert.ok(!svg.includes('<script'));
    assert.ok(svg.includes('&lt;/title&gt;&lt;script&gt;'));
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(!/(href|src)=|url\(|@import|<image|<foreignObject/.test(svg), 'no external references');
    // every tag opened is closed: a cheap well-formedness check without an XML parser
    const opens = (svg.match(/<(?!\/|\?|!)[a-zA-Z]+/g) ?? []).length;
    const selfClosed = (svg.match(/\/>/g) ?? []).length;
    const closes = (svg.match(/<\/[a-zA-Z]+>/g) ?? []).length;
    assert.equal(opens, selfClosed + closes);
    assert.equal(xmlEscape('a<b>&"\'\u0001'), 'a&lt;b&gt;&amp;&quot;&apos;');
  });

  it('card model uses ~ for approximate counts', () => {
    assert.equal(cardModel(assess(fx('react-web'))).stats[0].value, '3');
    assert.equal(cardModel(assess(fx('react-web-no-router'))).stats[0].value, '~2');
    assert.equal(cardModel(assess(fx('expo-risky'))).stats[0].value, '2');
  });
});

describe('assess: CLI', () => {
  const run = (args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: repo, encoding: 'utf8' });

  it('--json prints pure JSON on stdout', () => {
    const out = run(['assess', 'test/fixtures/assess/expo-risky', '--json']);
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).project.kind, 'expo');
  });

  it('--md prints Markdown; --svg writes a file and keeps stdout clean for --json', () => {
    const md = run(['assess', 'test/fixtures/assess/react-web', '--md']);
    assert.match(md.stdout, /^# Portability card/);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-svg-'));
    try {
      const f = path.join(tmp, 'card.svg');
      const out = run(['assess', 'test/fixtures/assess/express-app', '--json', '--svg', f]);
      assert.equal(JSON.parse(out.stdout).project.kind, 'express');
      assert.match(fs.readFileSync(f, 'utf8'), /^<svg /);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('default output is the card', () => {
    const out = run(['assess', 'test/fixtures/assess/flutter-app']);
    assert.match(out.stdout, /^╭─/);
    assert.match(out.stdout, /Flutter 3\.24\.0/);
  });
});

describe('assess: Vue, Angular and Svelte front ends', () => {
  it('detects the three frameworks with versions', () => {
    const v = detectProject(fx('vue-app')).detection;
    assert.equal(v.kind, 'vue');
    assert.equal(v.frameworkId, 'vue');
    assert.deepEqual(v.versions, ['Vue 3.5.0']);
    const a = detectProject(fx('angular-app')).detection;
    assert.equal(a.kind, 'angular');
    assert.deepEqual(a.versions, ['Angular 21.2.0']);
    assert.ok(a.evidence.includes('angular.json'));
    const s = detectProject(fx('svelte-app')).detection;
    assert.equal(s.kind, 'sveltekit');
    assert.deepEqual(s.versions, ['Svelte 5.0.0', 'SvelteKit 2.8.0']);
  });

  it('vue: reads the router, counts SFC habits and lists libraries to replace', () => {
    const r = assess(fx('vue-app'));
    assert.equal(r.counts.units, 3);
    assert.deepEqual(
      r.web?.routes.map((x) => x.route),
      ['/', '/article/:slug', '/login'],
    );
    assert.match(r.web?.adapter.routers[0] ?? '', /vue-router 4\.4\.0 \(hash history\)/);
    assert.equal(r.web?.adapter.bundler, 'vite');
    assert.deepEqual(r.risks.map((x) => x.package).sort(), ['pinia', 'vee-validate', 'vuetify']);
    const frontend = r.web?.split.frontend.join('\n') ?? '';
    assert.match(frontend, /1 options API/);
    assert.match(frontend, /1 scoped styles/);
    assert.match(frontend, /1 transitions/);
    assert.equal(r.web?.paths[0].id, 'vue-to-react');
    assert.equal(r.web?.paths[0].proven, false);
    assert.ok(r.nextSteps.some((s) => /web capture/.test(s)));
  });

  it('angular: reads routes, signals, rxjs and the NgModule-free shape', () => {
    const r = assess(fx('angular-app'));
    assert.deepEqual(
      r.web?.routes.map((x) => x.route),
      ['/', '/article/:slug', '/settings'],
    );
    assert.equal(r.web?.adapter.bundler, 'esbuild (Angular CLI)');
    assert.deepEqual(r.risks.map((x) => x.package).sort(), ['@angular/material', '@ngrx/store']);
    const frontend = r.web?.split.frontend.join('\n') ?? '';
    assert.match(frontend, /2 components/);
    assert.match(frontend, /1 rxjs pipes/);
    assert.match(frontend, /1 route guards/);
    assert.equal(r.web?.paths[0].to, 'react');
  });

  it('svelte: file-based routes become paths; no pack is claimed', () => {
    const r = assess(fx('svelte-app'));
    assert.deepEqual(r.web?.routes.map((x) => x.route).sort(), ['/', '/about', '/blog/:slug']);
    assert.equal(r.web?.paths[0].pack, null);
    assert.match(r.web?.split.frontend.join('\n') ?? '', /1 runes/);
    assert.equal(r.packs.length, 0);
  });
});
