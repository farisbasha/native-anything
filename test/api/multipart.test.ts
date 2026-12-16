import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { P } from '../../src/modes/api/config-reader.js';
import { resolve } from '../../src/modes/api/replay/engine.js';
import { boundaryFor, buildMultipart } from '../../src/modes/api/replay/multipart.js';
import type { CorpusRequest } from '../../src/modes/api/types.js';

const cfgOf = (requests: unknown[], extra: Record<string, unknown> = {}) =>
  parseApiConfig(
    {
      old: { baseUrl: 'http://127.0.0.1:1' },
      new: { baseUrl: 'http://127.0.0.1:2' },
      corpus: [{ kind: 'requests', requests }],
      ...extra,
    },
    '/tmp',
  );

describe('multipart builder', () => {
  it('writes exact CRLF bytes with a boundary derived from the request id', () => {
    const m = buildMultipart(
      {
        fields: { title: 'Hello', note: 'a "quoted" name' },
        files: [{ field: 'file', filename: 'a.txt', contentType: 'text/plain', text: 'line1\nline2' }],
      },
      'upload/one',
    );
    const b = boundaryFor('upload/one');
    assert.equal(m.contentType, `multipart/form-data; boundary=${b}`);
    assert.equal(
      Buffer.from(m.bytes).toString('utf8'),
      `--${b}\r\nContent-Disposition: form-data; name="title"\r\n\r\nHello\r\n` +
        `--${b}\r\nContent-Disposition: form-data; name="note"\r\n\r\na "quoted" name\r\n` +
        `--${b}\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\nline1\nline2\r\n` +
        `--${b}--\r\n`,
    );
    // the same request is the same bytes every time; another request id is another boundary
    assert.deepEqual(
      buildMultipart({ fields: { a: '1' } }, 'x').bytes,
      buildMultipart({ fields: { a: '1' } }, 'x').bytes,
    );
    assert.notEqual(boundaryFor('a'), boundaryFor('b'));
  });

  it('carries binary files through base64 untouched and summarises them in reports', () => {
    const raw = Buffer.from([0, 255, 13, 10, 0x80, 1]);
    const m = buildMultipart(
      { files: [{ field: 'f', filename: 'b.bin', base64: raw.toString('base64') }] },
      'bin',
    );
    const bytes = Buffer.from(m.bytes);
    assert.ok(bytes.includes(raw), 'binary content is in the body byte for byte');
    assert.ok(bytes.toString('latin1').includes('Content-Type: application/octet-stream'));
    assert.ok(m.display.includes('<6 bytes binary>'));
    assert.ok(!m.display.includes('ÿ'));
  });

  it('percent-encodes quotes and line breaks in field and file names', () => {
    const m = buildMultipart({ files: [{ field: 'a"b', filename: 'x\r\ny.txt', text: '' }] }, 'n');
    const s = Buffer.from(m.bytes).toString('utf8');
    assert.ok(s.includes('name="a%22b"; filename="x%0D%0Ay.txt"'));
  });

  it('round-trips through a real multipart parser', async () => {
    const m = buildMultipart(
      { fields: { k: 'v' }, files: [{ field: 'f', filename: 'f.txt', text: 'héllo' }] },
      'rt',
    );
    const fd = await new Response(Buffer.from(m.bytes), {
      headers: { 'content-type': m.contentType },
    }).formData();
    assert.equal(fd.get('k'), 'v');
    const f = fd.get('f') as File;
    assert.equal(f.name, 'f.txt');
    assert.equal(await f.text(), 'héllo');
  });

  it('substitutes variables into field values and text files, not into base64 or names', () => {
    const cfg = cfgOf([]);
    const req: CorpusRequest = {
      id: 'u/1',
      area: 'u',
      name: 'u',
      source: 'config',
      method: 'POST',
      path: '/x',
      headers: { 'Content-Type': 'text/plain' },
      form: {
        fields: { who: 'user-{{uid}}', missing: '{{nope}}' },
        files: [
          { field: 'f', filename: '{{uid}}.txt', text: 'for {{uid}}' },
          { field: 'g', filename: 'g.bin', base64: 'e3t1aWR9fQ==' },
        ],
      },
      captures: [],
    };
    const r = resolve(req, new Map([['uid', 'r9']]), cfg, 'old');
    const body = Buffer.from(r.bytes as Uint8Array).toString('utf8');
    assert.ok(body.includes('user-r9') && body.includes('for r9'));
    assert.ok(body.includes('filename="{{uid}}.txt"'), 'names are literal');
    assert.ok(body.includes('{{uid}}'), 'base64 content is decoded, never substituted');
    assert.deepEqual(r.unresolved, ['nope']);
    // a form sets its own Content-Type, replacing the shared one
    assert.match(r.headers['Content-Type'], /^multipart\/form-data; boundary=/);
    assert.equal(Object.keys(r.headers).filter((k) => k.toLowerCase() === 'content-type').length, 1);
  });
});

describe('form and sides config validation', () => {
  const bad = (request: Record<string, unknown>): string => {
    try {
      cfgOf([{ method: 'POST', path: '/x', ...request }]);
    } catch (e) {
      return (e as Error).message;
    }
    return '';
  };

  it('accepts a form and per-side overrides', () => {
    const cfg = cfgOf([
      {
        id: 'u',
        method: 'POST',
        path: '/page',
        sides: {
          old: { headers: { 'Next-Action': 'x' }, body: '[]', contentType: 'text/plain;charset=UTF-8' },
          new: { path: '/api/files', form: { fields: { a: 'b' } } },
        },
      },
    ]);
    assert.equal(cfg.corpus[0].kind, 'requests');
  });

  it('says what to fix', () => {
    assert.match(bad({ form: {} }), /\$\.corpus\[0\]\.requests\[0\]\.form: needs at least one entry/);
    assert.match(bad({ form: { fields: { a: 'b' }, typo: 1 } }), /form\.typo: is not a known field/);
    assert.match(
      bad({ form: { files: [{ field: 'f', filename: 'n' }] } }),
      /exactly one of "text".*"base64"/,
    );
    assert.match(
      bad({ form: { files: [{ field: 'f', filename: 'n', text: 'a', base64: 'AA==' }] } }),
      /exactly one of "text"/,
    );
    assert.match(
      bad({ form: { files: [{ field: 'f', filename: 'n', base64: '***' }] } }),
      /not valid base64/,
    );
    assert.match(bad({ form: { fields: { a: 'b' } }, json: {} }), /give only one of json, body, form/);
    assert.match(
      bad({ form: { fields: { a: 'b' } }, headers: { 'content-type': 'x' } }),
      /must not set Content-Type/,
    );
    assert.match(bad({ sides: { old: { header: {} } } }), /sides\.old\.header: is not a known field/);
    assert.match(bad({ sides: { newest: {} } }), /sides\.newest: is not a known field/);
    assert.match(bad({ sides: { new: { body: 'x', json: {} } } }), /give only one of json, body, form/);
    assert.match(bad({ sides: [] }), /sides: must be an object/);
  });

  it('P collects every problem, not only the first', () => {
    const p = new P();
    p.err('a', 'x');
    p.err('b', 'y');
    assert.equal(p.problems.length, 2);
  });

  it('sends trailingFields after the files, in the order written', () => {
    const m = buildMultipart(
      {
        fields: { _1_a: 'x' },
        files: [{ field: '_1_f', filename: 'a.txt', text: 'hi' }],
        trailingFields: { '0': '[null,"$K1"]', z: '2' },
      },
      'trail',
    );
    const t = Buffer.from(m.bytes).toString('utf8');
    const at = (s: string) => t.indexOf(s);
    assert.ok(at('name="_1_a"') < at('name="_1_f"'));
    assert.ok(at('name="_1_f"') < at('name="0"'));
    assert.ok(at('name="0"') < at('name="z"'));
    assert.ok(at('name="z"') < at(`--${boundaryFor('trail')}--`));
  });
});
