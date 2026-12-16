import assert from 'node:assert/strict';
import net from 'node:net';
import os from 'node:os';
import { describe, it } from 'node:test';
import { compareEffects } from '../../src/modes/api/compare/effects.js';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { counts } from '../../src/modes/api/findings.js';
import { HttpSink } from '../../src/modes/api/sinks/http.js';
import { SinkHub } from '../../src/modes/api/sinks/hub.js';
import { decodeQp, decodeWords, parseMessage, SmtpSink } from '../../src/modes/api/sinks/smtp.js';
import type { Exchange, RunResult, SinkEvent } from '../../src/modes/api/types.js';

/** Minimal SMTP client over a raw socket (no dependency): enough to prove the sink speaks SMTP. */
async function sendMail(port: number, from: string, to: string[], data: string): Promise<void> {
  const sock = net.connect(port, '127.0.0.1');
  sock.setEncoding('utf8');
  let buf = '';
  const waiters: (() => void)[] = [];
  sock.on('data', (d: string) => {
    buf += d;
    while (waiters.length && /\r\n$/.test(buf)) waiters.shift()?.();
  });
  const read = () =>
    new Promise<string>((resolve) => {
      const check = () => {
        const m = /(?:^|\r\n)(\d{3}) [^\r]*\r\n$/.exec(buf) ?? /^220 [^\r]*\r\n$/.exec(buf);
        if (m) {
          const r = buf;
          buf = '';
          resolve(r);
        } else waiters.push(check);
      };
      check();
    });
  const cmd = async (c: string) => {
    sock.write(`${c}\r\n`);
    return read();
  };
  await read();
  await cmd('EHLO test');
  await cmd(`MAIL FROM:<${from}>`);
  for (const t of to) await cmd(`RCPT TO:<${t}>`);
  await cmd('DATA');
  await cmd(`${data}\r\n.`);
  await cmd('QUIT');
  sock.destroy();
}

describe('smtp parsing', () => {
  it('decodes encoded words and quoted-printable', () => {
    assert.equal(decodeWords('=?utf-8?B?V2VsY29tZSDwn5GL?='), 'Welcome 👋');
    assert.equal(decodeWords('=?UTF-8?Q?Caf=C3=A9_menu?='), 'Café menu');
    assert.equal(decodeQp('caf=C3=A9 =\r\nok'), 'café ok');
  });
  it('parses subject, recipients and the text part of a multipart message', () => {
    const m = parseMessage(
      [
        'From: App <noreply@app.test>',
        'To: A <a@x.com>, b@x.com',
        'Subject: Hello',
        'Content-Type: multipart/alternative; boundary="B"',
        '',
        '--B',
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: quoted-printable',
        '',
        'Hi =C3=A9',
        '--B',
        'Content-Type: text/html',
        '',
        '<p>Hi</p>',
        '--B--',
        '',
      ].join('\r\n'),
    );
    assert.deepEqual(m.to, ['a@x.com', 'b@x.com']);
    assert.equal(m.subject, 'Hello');
    assert.equal(m.from, 'noreply@app.test');
    assert.equal(m.text, 'Hi é');
  });
});

describe('sinks', () => {
  it('the SMTP sink records a message sent over the wire (envelope, subject, body, dot-stuffing)', async () => {
    const s = new SmtpSink();
    const port = await s.start();
    await sendMail(
      port,
      'noreply@app.test',
      ['alice@example.com'],
      'From: noreply@app.test\r\nTo: alice@example.com\r\nSubject: Welcome to Conduit\r\n\r\nHi alice,\r\n..a dotted line\r\nbye',
    );
    await s.stop();
    assert.equal(s.events.length, 1);
    const e = s.events[0];
    assert.deepEqual([e.kind, e.to, e.subject], ['email', ['alice@example.com'], 'Welcome to Conduit']);
    assert.equal(e.text, 'Hi alice,\n.a dotted line\nbye');
  });
  it('the HTTP sink records method, path and JSON body and answers 200', async () => {
    const h = new HttpSink();
    const port = await h.start();
    const r = await fetch(`http://127.0.0.1:${port}/hooks/user-created?x=1`, {
      method: 'POST',
      body: '{"id":5}',
    });
    assert.equal(r.status, 200);
    await h.stop();
    assert.deepEqual(h.events, [
      { kind: 'http', method: 'POST', path: '/hooks/user-created?x=1', body: { id: 5 } },
    ]);
  });
  it('the hub exposes addresses for the app and attributes events to the request that caused them', async () => {
    const cfg = parseApiConfig(
      {
        old: { baseUrl: 'http://a:1' },
        new: { baseUrl: 'http://b:2' },
        corpus: [{ kind: 'bruno', path: 'x' }],
        sinks: { smtp: {}, http: {}, settleMs: 5 },
      },
      os.tmpdir(),
    );
    const hub = new SinkHub(cfg);
    await hub.start();
    const env = hub.env();
    assert.ok(env.smtpPort && env.httpSinkUrl?.startsWith('http://127.0.0.1:'));
    await sendMail(env.smtpPort as number, 'a@b.c', ['x@y.z'], 'Subject: one\r\n\r\nbody');
    const ex = { id: 'r1' } as Exchange;
    await hub.hooks().afterStep?.({} as never, ex);
    assert.equal(ex.effects?.length, 1);
    const none = { id: 'r2' } as Exchange;
    await hub.hooks().afterStep?.({} as never, none);
    assert.equal(none.effects, undefined);
    await hub.stop();
  });
});

const cfg = parseApiConfig(
  {
    old: { name: 'old', baseUrl: 'http://a:1' },
    new: { name: 'new', baseUrl: 'http://b:2' },
    corpus: [{ kind: 'bruno', path: 'x' }],
  },
  os.tmpdir(),
);
const run = (side: 'old' | 'new', effects: SinkEvent[] | undefined, label = side as string): RunResult => ({
  label,
  side,
  vars: {},
  startedAt: '',
  ms: 0,
  extras: {},
  exchanges: [
    {
      id: 'auth/register',
      side,
      run: label,
      method: 'POST',
      path: '/api/users',
      reqHeaders: {},
      status: 201,
      headers: {},
      bodyText: '',
      ms: 1,
      unresolved: [],
      captured: { slug: 'abc-123' },
      effects,
    },
  ],
});
const mail = (subject: string, text = 'Hi', to = 'a@x.com'): SinkEvent => ({
  kind: 'email',
  to: [to],
  subject,
  text,
});

describe('effect comparator', () => {
  it('identical effects give no findings; ids and timestamps are normalised', () => {
    const o = run('old', [
      mail('Welcome 2026-12-15T10:00:00Z'),
      {
        kind: 'http',
        method: 'POST',
        path: '/hooks/u',
        body: { id: 41, at: '2026-12-15T10:00:00Z', slug: 'abc-123' },
      },
    ]);
    const n = run('new', [
      mail('Welcome 2027-01-01T00:00:00Z'),
      { kind: 'http', method: 'POST', path: '/hooks/u', body: { id: 99, at: 'x', slug: 'abc-123' } },
    ]);
    assert.deepEqual(
      compareEffects(cfg, [], o, n).findings.filter((f) => f.category !== 'effect-payload'),
      [],
    );
  });
  it('flags a changed subject and a forgotten webhook (the gate demo)', () => {
    const hook: SinkEvent = {
      kind: 'http',
      method: 'POST',
      path: '/hooks/user-created',
      body: { username: 'alice' },
    };
    const r = compareEffects(
      cfg,
      [],
      run('old', [mail('Welcome to Conduit'), hook]),
      run('new', [mail('Welcome to Conduit!')]),
    );
    assert.deepEqual(r.findings.map((f) => f.category).sort(), ['effect-missing', 'effect-subject']);
    assert.equal(r.findings.find((f) => f.category === 'effect-missing')?.severity, 'high');
    assert.match(
      r.findings.find((f) => f.category === 'effect-subject')?.fixHint ?? '',
      /Welcome to Conduit"/,
    );
    assert.deepEqual(r.totals, { old: { email: 1, http: 1 }, new: { email: 1, http: 0 } });
  });
  it('flags an extra email and a different recipient; body wording is low', () => {
    const extra = compareEffects(cfg, [], run('old', undefined), run('new', [mail('Hi')]));
    assert.equal(extra.findings[0].category, 'effect-extra');
    const rcpt = compareEffects(
      cfg,
      [],
      run('old', [mail('Hi', 'x', 'a@x.com')]),
      run('new', [mail('Hi', 'x', 'b@x.com')]),
    );
    assert.deepEqual(rcpt.findings.map((f) => f.category).sort(), ['effect-extra', 'effect-missing']);
    const body = compareEffects(cfg, [], run('old', [mail('Hi', 'one')]), run('new', [mail('Hi', 'two')]));
    assert.equal(body.findings[0].category, 'effect-body');
    assert.equal(body.findings[0].severity, 'low');
  });
  it('differences that also appear between two OLD runs are noise', () => {
    const r = compareEffects(cfg, [], run('old', [mail('A')]), run('new', [mail('B')]), [
      run('old', [mail('C')], 'old-noise-1'),
    ]);
    assert.equal(r.findings[0].noise, true);
    assert.equal(r.findings.filter(counts).length, 0);
  });
});
