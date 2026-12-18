import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const brand = path.join(root, 'brand');
const hasBrand = fs.existsSync(path.join(brand, 'node_modules'));
// In CI these tests must run: missing brand dependencies or Chrome fail there instead of skipping.
const inCi = process.env.CI === 'true';
const skip = !hasBrand && !inCi && 'run npm ci in brand/';
const needBrand = () =>
  assert.ok(
    hasBrand,
    'brand/node_modules is missing in CI: install it (npm ci --prefix brand) so the brand tests run',
  );
// biome-ignore lint/suspicious/noExplicitAny: the brand generator is plain JavaScript outside the TypeScript project
const load = (f: string): Promise<any> => import(path.join(brand, f));

test('the poster build fails on any layout problem', {
  skip,
}, async () => {
  needBrand();
  const { assertNoLayoutProblems } = await load('src/lib.mjs');
  assert.doesNotThrow(() => assertNoLayoutProblems([]));
  assert.throws(
    () => assertNoLayoutProblems(['overview-all.png: overlap: "head" and "lockup"']),
    /layout problems[\s\S]*overlap/,
  );
});

test('the overview, kind and illustrated posters have no overlap or overflow at every size, in both themes', {
  skip,
}, async () => {
  needBrand();
  const lib = await load('src/lib.mjs');
  const posters = await load('src/posters.mjs');
  const { loadFacts } = await load('src/facts.mjs');
  // The renderer needs the global WebSocket (Node 22+); on the Node 20 leg of the CI matrix the Node 22 leg renders.
  if (typeof WebSocket === 'undefined') return;
  try {
    lib.chromeBin();
  } catch (e) {
    if (inCi) throw e; // CI has Chrome: the layout test must run there
    return; // no Chrome here; CI runs it
  }
  const f = loadFacts();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-layout-'));
  const problems: string[] = [];
  try {
    for (const theme of posters.THEME_NAMES)
      for (const [w, h] of [
        [1280, 640],
        [1600, 900],
        [1200, 627],
      ]) {
        posters.useTheme(theme);
        const made: [string, { html: string }][] = [
          ['overview-all', posters.overviewPoster(f, { w, h })],
          ...posters.KINDS.map(
            (k: { id: string }) => [k.id, posters.kindPoster(k, f, { w, h })] as [string, { html: string }],
          ),
          ...posters.ILLUSTRATED.map(
            (c: { id: string }) =>
              [`illustrated-${c.id}`, posters.illustratedPoster(c.id, f, { w, h })] as [
                string,
                { html: string },
              ],
          ),
        ];
        for (const [name, c] of made) {
          const r = await lib.htmlToPng(c.html, path.join(tmp, `${name}-${theme}-${w}.png`), w, h, {
            scale: 1,
          });
          for (const p of r.problems) problems.push(`${name} ${theme} ${w}x${h}: ${p}`);
        }
      }
  } finally {
    await lib.closeBrowser();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  assert.deepEqual(problems, []);
});

test('illustrated posters claim no run, say "Illustration" and use a verified pair', {
  skip,
}, async () => {
  needBrand();
  const posters = await load('src/posters.mjs');
  const { loadFacts, verifiedIds } = await load('src/facts.mjs');
  const f = loadFacts();
  const verified = verifiedIds(f);
  for (const c of posters.ILLUSTRATED) {
    assert.ok(verified.includes(c.pack), `${c.id}: ${c.pack} is not verified`);
    const made = posters.illustratedPoster(c.id, f);
    assert.deepEqual(made.claims, []);
    const text = posters.visibleText(made.html);
    assert.match(text, /\bIllustration\b/);
    assert.doesNotMatch(
      text,
      /\b\d+ of \d+\b|\bmatch(es)?\b|\bpx different\b|\brun \d{6,}/i,
      `${c.id} pairs the drawing with a result`,
    );
    assert.deepEqual(posters.checkSpec(c.id, made, verified), []);
  }
});

test('the "app" rule passes product names with "App" and still fails our own "app" wording', {
  skip,
}, async () => {
  needBrand();
  const posters = await load('src/posters.mjs');
  const spec = (words: string) => ({
    html: `<div class="cv"><h1>${words}</h1><div class="tm">${posters.TM_LINE}</div></div>`,
    claims: [],
  });
  const appProblems = (words: string) =>
    posters.checkSpec('t', spec(words), []).filter((p: string) => p.includes('says "app"'));
  // proper names: exact and case-sensitive
  assert.deepEqual(appProblems('Create React App to Vite'), []);
  assert.deepEqual(appProblems('Next.js Pages Router to Next.js App Router'), []);
  // our own wording: still a failure, next to a proper name too
  assert.equal(appProblems('Rewrite your app').length, 1);
  assert.equal(appProblems('Your App, rewritten').length, 1);
  assert.equal(appProblems('create react app to Vite').length, 1);
  assert.equal(appProblems('Create React App: move the apps').length, 1);
});
