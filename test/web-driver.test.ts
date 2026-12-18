import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import vm from 'node:vm';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import {
  DEFAULT_DETERMINISM,
  determinismScript,
  findChrome,
  PROFILES,
  serveStatic,
  WebSession,
} from '../src/modes/app/drivers/web/capture.js';
import { CdpConnection } from '../src/modes/app/drivers/web/cdp.js';
import { captureFlow } from '../src/modes/app/drivers/web/flow.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fixture = path.join(repo, 'test/fixtures/web');

describe('web driver: CDP pipe framing', () => {
  it('matches replies by id, splits NUL-delimited chunks and dispatches events', async () => {
    const toChrome = new PassThrough();
    const fromChrome = new PassThrough();
    const sent: string[] = [];
    toChrome.on('data', (d: Buffer) => sent.push(...d.toString().split('\0').filter(Boolean)));
    const cdp = new CdpConnection(toChrome, fromChrome);
    const events: unknown[] = [];
    cdp.on('Page.loadEventFired', (p) => events.push(p));

    const a = cdp.send('A.one', { x: 1 });
    const b = cdp.send('B.two');
    await new Promise((r) => setImmediate(r));
    assert.equal(sent.length, 2);
    assert.deepEqual(JSON.parse(sent[0]), { id: 1, method: 'A.one', params: { x: 1 } });

    // Replies arrive out of order and split mid-message.
    const m2 = `${JSON.stringify({ id: 2, result: { ok: 'b' } })}\0`;
    const ev = `${JSON.stringify({ method: 'Page.loadEventFired', params: { t: 5 } })}\0`;
    const m1 = `${JSON.stringify({ id: 1, result: { ok: 'a' } })}\0`;
    fromChrome.write(m2.slice(0, 10));
    fromChrome.write(m2.slice(10) + ev + m1.slice(0, 5));
    fromChrome.write(m1.slice(5));
    assert.deepEqual(await b, { ok: 'b' });
    assert.deepEqual(await a, { ok: 'a' });
    assert.deepEqual(events, [{ t: 5 }]);
  });

  it('rejects on CDP errors and when the pipe closes', async () => {
    const toChrome = new PassThrough();
    const fromChrome = new PassThrough();
    const cdp = new CdpConnection(toChrome, fromChrome);
    const bad = cdp.send('X.fail');
    fromChrome.write(`${JSON.stringify({ id: 1, error: { message: 'nope' } })}\0`);
    await assert.rejects(bad, /nope/);
    const open = cdp.send('X.hang');
    fromChrome.end();
    await assert.rejects(open, /closed/);
    await assert.rejects(cdp.send('X.after'), /closed/);
  });
});

describe('web driver: deterministic shim', () => {
  const run = () => {
    const win: Record<string, unknown> = { performance: { now: () => 123 } };
    vm.runInNewContext(determinismScript(DEFAULT_DETERMINISM), {
      window: win,
      Date,
      Math,
      performance: win.performance,
    });
    return win;
  };
  it('freezes the clock', () => {
    const win = run() as { Date: DateConstructor };
    assert.equal(new win.Date().toISOString(), DEFAULT_DETERMINISM.now);
    assert.equal(win.Date.now(), new Date(DEFAULT_DETERMINISM.now).getTime());
    assert.equal(new win.Date(2020, 0, 5).getFullYear(), 2020);
  });
  it('tracks timeouts due within 5 s, so a capture can wait for them; longer, zero and cleared ones are not waited for', () => {
    const pending = new Map<number, () => void>();
    let next = 1;
    const win: Record<string, unknown> = {
      performance: { now: () => 123 },
      setTimeout: (fn: () => void, _ms?: number) => {
        const id = next++;
        pending.set(id, fn);
        return id;
      },
      clearTimeout: (id: number) => pending.delete(id),
    };
    vm.runInNewContext(determinismScript(DEFAULT_DETERMINISM), {
      window: win,
      Date,
      Math,
      performance: win.performance,
    });
    const w = win as {
      setTimeout: (f: () => void, ms?: number) => number;
      clearTimeout: (id: number) => void;
      __rwaTimersDue?: () => number;
    };
    assert.equal(typeof w.__rwaTimersDue, 'function');
    assert.equal(w.__rwaTimersDue?.(), 0, 'nothing pending');
    let fired = 0;
    const toast = w.setTimeout(() => fired++, 3200);
    w.setTimeout(() => fired++, 20000);
    w.setTimeout(() => fired++, 0);
    const left = w.__rwaTimersDue?.() ?? 0;
    assert.ok(left > 3000 && left <= 3200, `a 3.2 s toast is waited for (${left} ms left)`);
    pending.get(toast)?.();
    assert.equal(fired, 1, 'the callback runs');
    assert.equal(
      w.__rwaTimersDue?.(),
      0,
      'a fired timeout is no longer pending; 20 s and 0 ms ones never count',
    );
    const gone = w.setTimeout(() => fired++, 1000);
    w.clearTimeout(gone);
    assert.equal(w.__rwaTimersDue?.(), 0, 'a cleared timeout is not waited for');
  });
  it('seeds Math.random identically on every run', () => {
    const seq = () => {
      const ctx = {
        window: {} as Record<string, unknown>,
        Date,
        Math: Object.create(Math) as Math,
        performance: { now: () => 1 },
      };
      vm.runInNewContext(
        `${determinismScript(DEFAULT_DETERMINISM).replace('Math.random =', 'Math.random =')}; out = [Math.random(), Math.random(), Math.random()]`,
        {
          ...ctx,
          out: [],
        },
      );
      return ctx;
    };
    const a: number[] = [];
    const b: number[] = [];
    for (const target of [a, b]) {
      const sandbox: Record<string, unknown> = {
        window: {},
        Date,
        Math: Object.create(Math),
        performance: { now: () => 1 },
      };
      vm.runInNewContext(
        `${determinismScript(DEFAULT_DETERMINISM)}; out = [Math.random(), Math.random(), Math.random()]`,
        sandbox,
      );
      target.push(...(sandbox.out as number[]));
    }
    assert.deepEqual(a, b);
    assert.ok(a.every((v) => v >= 0 && v < 1));
    assert.notEqual(a[0], a[1]);
    void seq;
  });
});

describe('web driver: static server', () => {
  it('serves files and falls back to index.html', async () => {
    const srv = await serveStatic(fixture);
    try {
      const home = await (await fetch(`${srv.url}/`)).text();
      assert.match(home, /Fixture app/);
      const deep = await (await fetch(`${srv.url}/some/route`)).text();
      assert.match(deep, /Fixture app/);
      const trav = await fetch(`${srv.url}/..%2f..%2fpackage.json`);
      assert.notEqual(trav.status, 200);
    } finally {
      await srv.close();
    }
  });

  it('answers 400 to a path that is not valid percent-encoding, and keeps serving (#614)', async () => {
    const srv = await serveStatic(fixture);
    try {
      // a CRA page whose %PUBLIC_URL% was left in index.html asks for this literal path
      const bad = await fetch(`${srv.url}/%PUBLIC_URL%/manifest.json`);
      assert.equal(bad.status, 400);
      await bad.text();
      const next = await fetch(`${srv.url}/`);
      assert.equal(next.status, 200);
      assert.match(await next.text(), /Fixture app/);
    } finally {
      await srv.close();
    }
  });
});

describe('web driver: static server, multi-page export', () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-export-'));
  const write = (f: string, body: string) => {
    fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true });
    fs.writeFileSync(path.join(site, f), body);
  };
  write('index.html', 'HOME');
  write('login.html', 'LOGIN');
  write('login.txt', 'LOGIN-PAYLOAD');
  write('article/aa.html', 'ARTICLE-AA');
  write('docs/index.html', 'DOCS');
  write('404.html', 'NOT-FOUND');

  it('serves <path>.html, <path>/index.html and the export 404 page with status 404', async () => {
    const srv = await serveStatic(site);
    try {
      const get = async (p: string) => {
        const r = await fetch(`${srv.url}${p}`);
        return [r.status, await r.text()];
      };
      assert.deepEqual(await get('/'), [200, 'HOME']);
      assert.deepEqual(await get('/login'), [200, 'LOGIN']);
      assert.deepEqual(await get('/login/'), [200, 'LOGIN']);
      assert.deepEqual(await get('/article/aa'), [200, 'ARTICLE-AA']);
      assert.deepEqual(await get('/docs'), [200, 'DOCS']);
      assert.deepEqual(await get('/nope'), [404, 'NOT-FOUND']);
      assert.deepEqual(await get('/article/zz'), [404, 'NOT-FOUND']);
      const payload = await fetch(`${srv.url}/login.txt`);
      assert.match(payload.headers.get('content-type') ?? '', /^text\/plain/);
    } finally {
      await srv.close();
    }
  });

  it('keeps the single-page fallback when the build has no 404.html', async () => {
    fs.rmSync(path.join(site, '404.html'));
    const srv = await serveStatic(site);
    try {
      const r = await fetch(`${srv.url}/nope`);
      assert.deepEqual([r.status, await r.text()], [200, 'HOME']);
    } finally {
      await srv.close();
    }
  });
});

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('web driver: headless Chrome', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('names a wrapped field by the words of its label, not by its options or its content', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-label-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body>
<label>Muscle group<select><option>CHEST</option><option>BACK</option></select></label>
<label><b>Notes</b><textarea>bring a towel</textarea></label>
<label for="unit">Unit</label><select id="unit"><option>kg</option></select>
<label>Agree <input type="checkbox"></label></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const names = (await s.tree()).items
        .filter((i) => ['select', 'textarea', 'input'].includes(i.kind ?? ''))
        .map((i) => i.name);
      assert.deepEqual(names, ['Muscle group', 'Notes', 'Unit', 'Agree']);
    } finally {
      await s.close();
      await srv.close();
    }
  });

  it('declares the look of what is drawn: runs, the painted box, placeholder, the text on a control', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-look-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="margin:0;background:#fff;color:#111;font:16px/24px sans-serif">
<div style="background:#eee;border:1px solid #ccc;border-radius:8px;padding:8px;opacity:.5"><p style="margin:0;text-transform:uppercase">Plain <b style="background:#ff0">tag</b></p></div>
<button aria-label="Delete" style="color:#c00">\u2715</button>
<input type="checkbox" aria-label="Agree">
<input placeholder="Ann" aria-label="Name" style="text-align:center">
<a href="#x" style="display:block"><span>One</span><p>Two</p></a></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const tree = await s.tree();
      assert.equal(tree.capabilities?.look, true);
      const by = (t: string) => tree.items.find((i) => i.text === t || i.name === t);
      const p = tree.items.find((i) => i.kind === 'p' && i.look?.runs?.length === 2)?.look;
      assert.equal(p?.bg, '#f7f7f7');
      assert.equal(p?.surface?.radius, 8);
      assert.deepEqual(p?.surface?.borders.t, [1, '#e6e6e6']);
      assert.deepEqual(
        p?.runs?.map((r) => [r.fontWeight, r.transform, r.bg]),
        [
          [400, 'uppercase', undefined],
          [700, 'uppercase', '#ffff80'],
        ],
      );
      assert.equal(by('Delete')?.look?.runs?.[0].text, '\u2715');
      assert.equal(by('Delete')?.look?.runs?.[0].fg, '#cc0000');
      assert.equal(by('Agree')?.look?.native, true);
      assert.equal(by('Agree')?.look?.runs, undefined);
      assert.deepEqual(by('Name')?.look?.placeholder?.text, 'Ann');
      assert.match(by('Name')?.look?.placeholder?.color ?? '', /^#[0-9a-f]{6}$/);
      assert.equal(by('Name')?.look?.align, 'center');
      assert.equal(by('Two')?.look?.inControl, true);
    } finally {
      await s.close();
      await srv.close();
    }
  });

  it('answers prefers-color-scheme itself, not with the setting of the machine', async () => {
    for (const colorScheme of [undefined, 'light', 'dark'] as const) {
      const s = await WebSession.open({
        profile: PROFILES['galaxy-a22-5g'],
        determinism: { ...DEFAULT_DETERMINISM, colorScheme },
      });
      try {
        const dark = await s.eval<boolean>("matchMedia('(prefers-color-scheme: dark)').matches");
        assert.equal(dark, colorScheme === 'dark');
      } finally {
        await s.close();
      }
    }
  });

  it('marks what is under a blurring backdrop, and only that', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-blur-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">
<button style="position:absolute;top:20px;left:20px">Under</button><button style="position:absolute;top:20px;left:250px">Beside</button>
<div style="position:fixed;top:0;left:0;width:200px;height:200px;background:rgba(0,0,0,.4);backdrop-filter:blur(4px)"></div>
<div role="dialog" style="position:fixed;top:300px;left:20px;backdrop-filter:blur(4px)"><button>Inside</button></div></body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const tree = await s.tree();
      const under = (n: string) => tree.items.find((i) => i.name === n)?.underBackdrop === true;
      assert.equal(under('Under'), true);
      assert.equal(under('Beside'), false);
      assert.equal(under('Inside'), false, 'the content of the blurring layer itself is not under it');
      assert.deepEqual(tree.meta?.fonts, [], 'no web font on this page');
    } finally {
      await s.close();
      await srv.close();
    }
  });

  it('scrolls, blurs, and keeps going after a state that cannot be reached', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-flow-'));
    const out = path.join(dir, 'out');
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, 'gone.tree.json'), '{"stale":true}');
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><header style="position:sticky;top:0;height:40px;background:#eee">Head</header>
<label for="a">Field</label><input id="a"><p style="margin:0;padding-top:1000px">Far</p><div style="height:900px"></div></body>`,
    );
    fs.writeFileSync(
      path.join(dir, 'inner.html'),
      `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><div style="height:700px;overflow-y:auto"><p style="margin:0;padding-top:1000px">Far</p><div style="height:900px"></div></div></body>`,
    );
    const failed: string[] = [];
    const trees = await captureFlow({
      target: dir,
      outDir: out,
      onFailed: (s) => void failed.push(s),
      flow: {
        states: [
          { name: 'top' },
          { name: 'scrolled', actions: [{ scroll: 600 }] },
          { name: 'gone', actions: [{ tap: 'No such button' }] },
          { name: 'too-far', actions: [{ scroll: 99999 }] },
          { name: 'inner', start: '/inner.html', actions: [{ scroll: 600 }] },
          { name: 'typed', actions: [{ type: { selector: '#a', text: 'x' } }, { blur: true }] },
        ],
      },
    });
    assert.deepEqual(failed, ['gone', 'too-far']);
    assert.equal(fs.existsSync(path.join(out, 'gone.tree.json')), false, 'a stale capture is removed');
    assert.match(fs.readFileSync(path.join(out, 'gone.failed.json'), 'utf8'), /No such button/);
    const y = (s: string, t: string) => trees[s].items.find((i) => i.text === t)?.textRect?.y ?? Number.NaN;
    assert.ok(Math.abs(y('top', 'Far') - y('scrolled', 'Far') - 600) < 1);
    assert.equal(
      Math.round(y('scrolled', 'Head')),
      Math.round(y('top', 'Head')),
      'a sticky header stays where it is seen',
    );
    assert.ok(y('inner', 'Far') > 350 && y('inner', 'Far') < 450);
  });

  it('settles after the own timeouts of the page of up to 5 s: a toast gone by then is gone in the capture, a 20 s banner stays', async () => {
    const srv = await serveStatic(fixture);
    try {
      const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
      try {
        await s.goto(`${srv.url}/timers.html`);
        const texts = async () => (await s.tree()).items.map((i) => i.text);
        let t = await texts();
        assert.ok(!t.includes('Load toast'), 'a timeout set while loading has fired before the load settles');
        assert.ok(t.includes('Long banner'), 'a 20 s timeout is not waited for');
        assert.ok(t.includes('Cancelled'), 'a cleared timeout never fires');
        await s.tapText('Sign in');
        t = await texts();
        assert.ok(
          !t.includes('Welcome back'),
          'the toast of the tap is gone, as on the port, which cannot capture inside its 1.5 s',
        );
        assert.ok(t.includes('Long banner'));
        await s.tapText('Save');
        // Its timeout is set after the action returned (after an await and frames): the capture must come after it has run, so
        // nothing is still due and the toast never shows up later.
        await new Promise((r) => setTimeout(r, 400));
        t = await texts();
        assert.ok(
          !t.includes('Saved'),
          'a toast that appears after the capture means the capture came too early',
        );
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
    }
  });

  it('captures a phone-sized page deterministically and returns an element tree', async () => {
    const srv = await serveStatic(fixture);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-test-'));
    const shots: string[] = [];
    const trees: string[] = [];
    try {
      for (const run of [1, 2]) {
        const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
        try {
          await s.goto(srv.url);
          const tree = await s.capture(path.join(out, `run${run}`));
          assert.equal(tree.source, 'web');
          assert.deepEqual([tree.viewport.w, tree.viewport.h, tree.viewport.scale], [384, 762, 2.8125]);
          const byText = (t: string) => tree.items.find((i) => i.text === t || i.name === t);
          assert.equal(byText('Fixture app')?.role, 'heading');
          assert.equal(byText('Go')?.role, 'button');
          assert.equal(byText('Go')?.interactive, true);
          assert.equal(byText('Name')?.role, 'textbox');
          assert.ok(
            tree.items.some((i) => i.text === '2026-03-02'),
            'frozen clock reaches the page',
          );
          // CSS animation is off: the card sits at its laid-out x (12), not mid-translate.
          const card = tree.items.find((i) => i.role === 'container' && i.rect.w > 300 && i.rect.h < 200);
          assert.equal(Math.round(card?.rect.x ?? -1), 12);
          const goBtn = byText('Go');
          assert.equal(goBtn?.style?.bg, '#3b5bdb');
          assert.equal(goBtn?.style?.fg, '#ffffff');
          await s.tapText('Go');
          assert.ok((await s.tree()).items.some((i) => i.text === 'tapped'));
          shots.push(path.join(out, `run${run}.png`));
          trees.push(
            JSON.stringify(
              tree.items.map((i) => [
                i.role,
                i.text,
                i.name,
                Math.round(i.rect.x),
                Math.round(i.rect.y),
                Math.round(i.rect.w),
                Math.round(i.rect.h),
              ]),
            ),
          );
          const rnd = tree.items.find((i) => /^0\.\d+$/.test(i.text))?.text;
          assert.ok(rnd, 'seeded random value is rendered');
          shots.push(rnd);
        } finally {
          await s.close();
        }
      }
      // Same page twice: the same seeded random text and the same element frames. Pixels may differ by
      // a few anti-aliasing pixels between runs on some platforms, so they are compared with a budget.
      assert.equal(shots[1], shots[3]);
      assert.equal(trees[0], trees[1]);
      const a = PNG.sync.read(fs.readFileSync(shots[0]));
      const b = PNG.sync.read(fs.readFileSync(shots[2]));
      const diff = pixelmatch(a.data, b.data, undefined, a.width, a.height, { threshold: 0.1 });
      assert.ok(diff < a.width * a.height * 0.002, `${diff} pixels differ between two captures`);
      const png = fs.readFileSync(path.join(out, 'run1.png'));
      assert.equal(png.readUInt32BE(16), 1080);
      assert.equal(png.readUInt32BE(20), 2143);
    } finally {
      await srv.close();
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('web driver: page checks (Chrome)', () => {
  const haveChrome = (() => {
    try {
      return Boolean(findChrome());
    } catch {
      return false;
    }
  })();
  it('records console errors and exceptions, the page without JavaScript, a click by selector and the clock of the flow', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-page-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title><h1>From the server</h1><p id="x"></p><button class="icon" onclick="document.getElementById('x').textContent='year ' + new Date().getFullYear()"><svg width="20" height="20"></svg></button><script>document.getElementById('x').textContent = 'From a script'; console.error('bad news'); setTimeout(() => { throw new Error('too late'); }, 5);</script>`,
    );
    const out = path.join(dir, 'out');
    try {
      const trees = await captureFlow({
        target: dir,
        outDir: out,
        device: 'desktop-1280',
        console: true,
        noJs: true,
        flow: {
          now: '2030-01-15T09:00:00Z',
          states: [{ name: 'loaded' }, { name: 'clicked', actions: [{ click: 'button.icon' }] }],
        },
      });
      const texts = (t: { items: { text: string }[] }) => t.items.map((i) => i.text).filter(Boolean);
      assert.deepEqual(texts(trees.loaded), ['From the server', 'From a script']);
      assert.ok(texts(trees.clicked).includes('year 2030'), 'the clock of the flow file reaches the page');
      const noJs = JSON.parse(fs.readFileSync(path.join(out, 'no-js/loaded.tree.json'), 'utf8'));
      assert.deepEqual(texts(noJs), ['From the server']);
      assert.ok(fs.existsSync(path.join(out, 'no-js/loaded.png')));
      const log = JSON.parse(fs.readFileSync(path.join(out, 'loaded.page.json'), 'utf8'));
      assert.equal(log.address, '/');
      assert.deepEqual(
        log.messages.map((m: { kind: string; text: string }) => [m.kind, m.text.split('\n')[0]]),
        [
          ['console-error', 'bad news'],
          ['exception', 'Error: too late'],
        ],
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('web driver: actions that load a new page (Chrome)', () => {
  const haveChrome = (() => {
    try {
      return Boolean(findChrome());
    } catch {
      return false;
    }
  })();
  it('a submit that posts a form and follows a redirect is captured on the page it ends on', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    // A server-rendered application: the form posts, the server answers 303, the browser loads the next page.
    const srv = http.createServer((req, res) => {
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (c) => {
          body += c;
        });
        req.on('end', () => {
          const name = new URLSearchParams(body).get('name') ?? '';
          setTimeout(() => {
            res.writeHead(303, { location: `/done?name=${encodeURIComponent(name)}` });
            res.end();
          }, 400);
        });
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html' });
      const u = new URL(req.url ?? '/', 'http://x');
      res.end(
        u.pathname === '/done'
          ? `<!doctype html><title>done</title><h1>Saved ${u.searchParams.get('name')}</h1><input id="after" aria-label="After" oninput="document.getElementById('echo').textContent = this.value"><p id="echo"></p>`
          : '<!doctype html><title>form</title><form method="post"><input name="name"><button type="submit">Send</button><a href="/done?name=link">Link</a></form>',
      );
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const port = (srv.address() as { port: number }).port;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-nav-'));
    try {
      // several times: the failure this guards against was a race with the page load (a slow answer: 400 ms)
      for (let i = 0; i < 4; i++) {
        const trees = await captureFlow({
          target: `http://127.0.0.1:${port}`,
          outDir: path.join(dir, String(i)),
          device: 'desktop-1280',
          flow: {
            states: [
              {
                name: 'submitted',
                actions: [
                  { type: { selector: 'input[name=name]', text: `n${i}` } },
                  { click: 'button[type=submit]' },
                  // the next action already needs the next page
                  { type: { selector: '#after', text: 'typed' } },
                ],
              },
              { name: 'tapped', actions: [{ tap: 'Link' }] },
            ],
          },
        });
        const texts = (t: { items: { text: string }[] }) => t.items.map((it) => it.text).filter(Boolean);
        assert.ok(texts(trees.submitted).includes(`Saved n${i}`), texts(trees.submitted).join(' | '));
        assert.ok(
          texts(trees.submitted).includes('typed'),
          `the action after the submit ran on the new page: ${texts(trees.submitted).join(' | ')}`,
        );
        assert.ok(texts(trees.tapped).includes('Saved link'));
      }
    } finally {
      srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a click that loads an iframe is not taken for a page load', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 60_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-frame-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title><button onclick="const f = document.createElement('iframe'); f.src = '/frame.html'; document.body.append(f)">Open</button>`,
    );
    fs.writeFileSync(path.join(dir, 'frame.html'), '<!doctype html><p>inside</p>');
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(srv.url);
      const t0 = Date.now();
      await s.clickSelector('button');
      assert.ok(Date.now() - t0 < 10_000, 'the click waited for a page load that never comes');
      assert.equal(await s.eval('document.querySelectorAll("iframe").length'), 1);
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a click that only changes the hash (a single-page router) does not wait for a page load', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 60_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-hash-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title><a href="#/next">Next</a><p id="r"></p><script>addEventListener('hashchange', () => { document.getElementById('r').textContent = 'route ' + location.hash; history.pushState(null, '', '#/pushed'); });</script>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(srv.url);
      const t0 = Date.now();
      await s.tapText('Next');
      assert.ok(Date.now() - t0 < 10_000, 'the click waited for a page load that never comes');
      assert.equal(await s.eval('document.getElementById("r").textContent'), 'route #/next');
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
