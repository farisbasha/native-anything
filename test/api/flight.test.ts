import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { capturedValues, normaliseJson } from '../../src/modes/api/compare/normalise.js';
import { compareExchanges } from '../../src/modes/api/compare/response.js';
import { DEFAULT_BODY_NORMALISE, parseApiConfig } from '../../src/modes/api/config.js';
import { decodeFlight, parseRows } from '../../src/modes/api/normalisers/flight.js';
import { decodeBody, isOn, NORMALISERS } from '../../src/modes/api/normalisers/registry.js';
import type { BodyNormalise, Exchange } from '../../src/modes/api/types.js';

const ok = '0:{"a":"$@1","f":"","b":"development"}\n';

/** Shapes a Next.js server action answers (React Flight rows), written from the row protocol. */
const FIXTURES = {
  success: `${ok}1:{"success":true,"file":{"id":"f_1","name":"a.txt","size":5,"createdAt":"$D2026-01-02T03:04:05.000Z"}}\n`,
  redirectOnly: `${ok}2:HL["/_next/static/css/app.css",{"as":"style"}]\n3:I["(app-pages-browser)/./app/ui.js",["static/chunks/app.js"],"default"]\n1:"$undefined"\n`,
  idlessHint: `2:"x"\n:HL["/_next/static/css/app.css","style"]\n${ok}1:{"success":true}\n`,
  failure: `${ok}1:{"success":false,"error":"File too large"}\n`,
  tags: `${ok}1:{"owner":"$2","big":"$n9007199254740993","small":"$n42","price":"$$5","gone":"$undefined","lazy":"$L3","tags":["a","$undefined","$$b"],"odd":"$Zweird","again":"$@2"}\n2:{"name":"bob"}\n3:I["(x)",[],"default"]\n`,
  textRow: `${ok}1:{"doc":"$2"}\n2:T5,he\nlo\n`,
};

describe('flight decoder', () => {
  it('returns the result row of a success, dates as ISO strings', () => {
    assert.deepEqual(decodeFlight(FIXTURES.success), {
      value: {
        success: true,
        file: { id: 'f_1', name: 'a.txt', size: 5, createdAt: '2026-01-02T03:04:05.000Z' },
      },
    });
  });

  it('reads a redirect-only response (undefined result, hint and import rows) as null', () => {
    assert.deepEqual(decodeFlight(FIXTURES.redirectOnly), { value: null });
  });

  it('skips a hint row that has no id and reads the result around it', () => {
    assert.deepEqual(decodeFlight(FIXTURES.idlessHint), { value: { success: true } });
  });

  it('reads a navigation payload (root without a) as null', () => {
    assert.deepEqual(decodeFlight('0:{"b":"id","i":false,"t":{"s":""}}\n'), { value: null });
  });

  it('reads the navigation payload of Next.js 15.6 ({b,f,S}, no a) as null, whatever page it carries', () => {
    const page = (p: string) => `0:{"b":"id","f":[[["",{"children":["${p}",{}]}],null]],"S":false}\n`;
    assert.deepEqual(decodeFlight(page('dashboard')), { value: null });
    assert.deepEqual(decodeFlight(page('sign-in')), { value: null });
  });

  it('does not drop a result: an action root keeps a, and a root without the flag is compared as it is', () => {
    assert.deepEqual(decodeFlight('0:{"a":"$@1","f":"","b":"id","S":false}\n1:{"error":"no"}\n'), {
      value: { error: 'no' },
    });
    assert.deepEqual(decodeFlight('0:{"b":"id","f":[1]}\n'), { value: { b: 'id', f: [1] } });
  });

  it('keeps {success:false,error}', () => {
    assert.deepEqual(decodeFlight(FIXTURES.failure), { value: { success: false, error: 'File too large' } });
  });

  it('resolves the common tags and keeps unknown ones as strings', () => {
    assert.deepEqual(decodeFlight(FIXTURES.tags), {
      value: {
        owner: { name: 'bob' },
        big: '9007199254740993', // beyond a JSON number: the digits
        small: 42,
        price: '$5',
        tags: ['a', null, '$b'],
        odd: '$Zweird',
        again: { name: 'bob' },
      },
    });
  });

  it('reads text rows by their byte length, newlines included', () => {
    assert.deepEqual(decodeFlight(FIXTURES.textRow), { value: { doc: 'he\nlo' } });
  });

  it('answers a result that sits in row 0 itself (older Next versions) and survives a missing row', () => {
    assert.deepEqual(decodeFlight('0:{"ok":true}\n'), { value: { ok: true } });
    assert.deepEqual(decodeFlight('0:{"a":"$@9"}\n'), { value: '$@9' });
  });

  it('declines text that is not Flight rows', () => {
    assert.equal(decodeFlight('hello'), undefined);
    assert.equal(decodeFlight('<html>0:x</html>'), undefined);
    assert.equal(decodeFlight('1:{"a":1}\n'), undefined); // no row 0
    assert.equal(parseRows(''), undefined);
  });

  it('does not loop on a self-referencing row', () => {
    assert.deepEqual(decodeFlight('0:{"a":"$@1"}\n1:{"me":"$@1"}\n'), { value: { me: '$@1' } });
  });
});

describe('flight is a registered, switchable normaliser', () => {
  const n = NORMALISERS.find('flight');
  const opts = (on?: boolean): BodyNormalise => ({
    ...DEFAULT_BODY_NORMALISE,
    ...(on === undefined ? {} : { extra: { flight: on } }),
  });
  const ctx = (on?: boolean) => ({ opts: opts(on), captured: capturedValues([]) });
  const headers = { 'content-type': 'text/x-component' };

  it('is off by default and on with normalise.body.flight', () => {
    assert.ok(n);
    assert.equal(isOn(n, opts()), false);
    assert.equal(decodeBody(FIXTURES.success, headers, ctx()), undefined);
    assert.ok(decodeBody(FIXTURES.success, headers, ctx(true)));
    assert.equal(
      parseApiConfig(
        {
          old: { baseUrl: 'http://127.0.0.1:1' },
          new: { baseUrl: 'http://127.0.0.1:2' },
          corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/' }] }],
          normalise: { body: { flight: true } },
        },
        '/tmp',
      ).normalise.body.extra?.flight,
      true,
    );
  });

  it('only looks at text/x-component bodies', () => {
    assert.equal(decodeBody(FIXTURES.success, { 'content-type': 'text/plain' }, ctx(true)), undefined);
    assert.equal(decodeBody(FIXTURES.success, { 'content-type': 'application/json' }, ctx(true)), undefined);
  });

  it('decoded JSON goes through the other rules (timestamps masked)', () => {
    const d = decodeBody(FIXTURES.success, headers, ctx(true));
    const j = normaliseJson(d?.value, ctx(true)) as { file: { createdAt: string } };
    assert.match(j.file.createdAt, /^<ts:/);
  });
});

describe('flight in the response comparison', () => {
  const cfg = (flight: boolean) =>
    parseApiConfig(
      {
        old: { baseUrl: 'http://127.0.0.1:1' },
        new: { baseUrl: 'http://127.0.0.1:2' },
        corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/' }] }],
        normalise: { body: { flight } },
      },
      '/tmp',
    );
  const ex = (side: 'old' | 'new', ct: string, bodyText: string): Exchange => ({
    id: 'up/1',
    side,
    run: side,
    method: 'POST',
    path: '/x',
    reqHeaders: {},
    status: 200,
    headers: { 'content-type': ct },
    bodyText,
    json: ct.includes('json') ? JSON.parse(bodyText) : undefined,
    ms: 1,
    unresolved: [],
    captured: {},
  });
  const run = (flight: boolean, oldBody: string, newBody: string) =>
    compareExchanges(ex('old', 'text/x-component', oldBody), ex('new', 'application/json', newBody), {
      cfg: cfg(flight),
      oldName: 'old',
      newName: 'new',
      oldCaptured: capturedValues([]),
      newCaptured: capturedValues([]),
    });
  const newJson = JSON.stringify({
    success: true,
    file: { id: 'f_2', name: 'a.txt', size: 5, createdAt: '2027-05-05T00:00:00.000Z' },
  });

  it('a Flight body equals the JSON route that carries the same result', () => {
    assert.deepEqual(run(true, FIXTURES.success, newJson), []);
  });

  it('a changed field in the JSON is reported (it must still differ)', () => {
    const f = run(true, FIXTURES.success, newJson.replace('"size":5', '"size":6'));
    assert.equal(f.length, 1);
    assert.equal(f[0].category, 'value');
    assert.match(JSON.stringify(f[0].evidence), /size/);
  });

  it('a different result in the Flight body is reported too', () => {
    assert.ok(run(true, FIXTURES.failure, newJson).length > 0);
  });

  it('with the switch off the two formats are different, as before', () => {
    const f = run(false, FIXTURES.success, newJson);
    assert.ok(f.some((x) => x.category === 'content-type'));
  });
});
