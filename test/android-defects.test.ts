import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(import.meta.dirname, '../..');
const script = path.join(repo, 'scripts/android-defects.mjs');

type Judge = (d: object, rec: object | null, scale: number) => { result: string; why: string };

const rec = (status: string, reasons: string[], clusters: object[] = []) => ({
  screen: 'list',
  status,
  reasons,
  pixel: { inkMatch: 97.1, clusters },
});

describe('android planted defects', async () => {
  const { judgeDefect } = (await import(pathToFileURL(script).href)) as { judgeDefect: Judge };

  it('a screen that still passes missed the defect', () => {
    assert.equal(
      judgeDefect({ id: 'd', screen: 'list', region: [0, 0, 10, 10] }, rec('pass', []), 2.625).result,
      'missed',
    );
  });

  it('a run where the port was not in front is an error, never a catch, even with a cluster over the region', () => {
    const away =
      'the port was not in front when its frame was taken (com.google.android.apps.nexuslauncher was): the capture shows another app, so this screen is not judged (did the app crash on start?)';
    const r = judgeDefect(
      { id: 'd', screen: 'list', region: [0, 0, 411, 914] },
      rec('fail', [away, 'ink match -121.96% < 98.5%'], [{ x: 0, y: 0, w: 1080, h: 2400, pixels: 644303 }]),
      2.625,
    );
    assert.equal(r.result, 'error');
    assert.match(r.why, /not in front/);
  });

  it('a run where the original was not in front is an error too', () => {
    const away =
      'the original was not in front when its frame was taken (com.android.systemui was): the capture shows another app, so this screen is not judged (did the app crash on start?)';
    assert.equal(
      judgeDefect(
        { id: 'd', screen: 'list', element: 'list' },
        rec('fail', [away, 'frame "list" moved']),
        2.625,
      ).result,
      'error',
    );
  });

  it('no run is an error, never a catch', () => {
    assert.equal(judgeDefect({ id: 'd', screen: 'list' }, null, 2.625).result, 'error');
  });

  it('caught by a cluster over the region (px converted to dp)', () => {
    const r = judgeDefect(
      { id: 'd', screen: 'list', region: [16, 89, 45, 45] },
      rec('fail', ['ink 97.1 %'], [{ x: 50, y: 240, w: 100, h: 100, pixels: 9000 }]),
      2.625,
    );
    assert.equal(r.result, 'caught');
    assert.match(r.why, /diff cluster 9000/);
  });

  it('a failure elsewhere is not a catch', () => {
    const r = judgeDefect(
      { id: 'd', screen: 'list', region: [16, 89, 45, 45] },
      rec('fail', ['ink 97.1 %'], [{ x: 900, y: 1700, w: 20, h: 20, pixels: 300 }]),
      2.625,
    );
    assert.equal(r.result, 'other finding only');
  });

  it('caught by a reason that names the element', () => {
    const r = judgeDefect(
      { id: 'd', screen: 'menu', element: 'About' },
      rec('fail', ['frame "About" moved 48 dp']),
      2.625,
    );
    assert.equal(r.result, 'caught');
  });

  it('score prints the table and fails when a run is missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-adef-'));
    const list = path.join(dir, 'defects.json');
    fs.writeFileSync(
      list,
      JSON.stringify({
        defects: [
          { id: 'a', screen: 'list', what: 'x', region: [0, 0, 411, 731] },
          { id: 'b', screen: 'list', what: 'y' },
        ],
      }),
    );
    fs.mkdirSync(path.join(dir, 'defects/a'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'defects/a/result.json'),
      JSON.stringify(rec('fail', [], [{ x: 0, y: 0, w: 10, h: 10, pixels: 200 }])),
    );
    const r = spawnSync(process.execPath, [script, 'score', list, dir], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /\| a \| list \| x \| caught/);
    assert.match(r.stdout, /\| b \| list \| y \| error/);
    assert.match(r.stdout, /1 of 2 caught/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('a defect whose screen the proof does not cover is not run, and is not counted', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-adef-'));
    const list = path.join(dir, 'defects.json');
    fs.writeFileSync(
      list,
      JSON.stringify({
        defects: [
          { id: 'a', screen: 'list', what: 'x', region: [0, 0, 411, 731] },
          { id: 'c', screen: 'stats', what: 'z' },
        ],
      }),
    );
    fs.mkdirSync(path.join(dir, 'defects/a'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'defects/c'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'defects/a/result.json'),
      JSON.stringify(rec('fail', [], [{ x: 0, y: 0, w: 10, h: 10, pixels: 200 }])),
    );
    fs.writeFileSync(
      path.join(dir, 'defects/c/not-run.txt'),
      'screen stats is not in this config: not run\n',
    );
    const r = spawnSync(process.execPath, [script, 'score', list, dir], { encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /\| c \| stats \| z \| not run/);
    assert.match(r.stdout, /1 of 1 caught\*\* \(1 not run/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
