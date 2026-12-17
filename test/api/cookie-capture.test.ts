import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { cookieValue, matchPatternError, matchValue, send } from '../../src/modes/api/replay/http.js';

describe('cookie captures', () => {
  it('reads one cookie from several Set-Cookie headers, ignoring attributes and deletions', () => {
    const lines = [
      'a.csrf=tok|hash; Path=/; HttpOnly; SameSite=Lax',
      'a.session=old; Path=/',
      'a.session=; Max-Age=0; Path=/',
      'a.session=new; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT',
    ];
    assert.equal(cookieValue(lines, 'a.csrf'), 'tok|hash');
    assert.equal(cookieValue(lines, 'a.session'), 'new');
    assert.equal(cookieValue(lines, 'nope'), undefined);
    assert.equal(cookieValue(undefined, 'x'), undefined);
  });

  it('send() keeps every Set-Cookie header and does not follow redirects', async () => {
    const srv = http.createServer((_req, res) => {
      res.writeHead(302, { location: '/x', 'set-cookie': ['one=1; Path=/', 'two=2; HttpOnly'] });
      res.end();
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const { port } = srv.address() as { port: number };
    try {
      const r = await send(`http://127.0.0.1:${port}`, { method: 'POST', path: '/', headers: {} }, 5000);
      assert.equal(r.status, 302);
      assert.equal(r.headers.location, '/x');
      assert.equal(cookieValue(r.setCookies, 'two'), '2');
    } finally {
      srv.close();
    }
  });
});

describe('match: captures (a value in the body text)', () => {
  it('reads the first group, or the whole match without a group', () => {
    const html =
      '<form><input type="hidden" name="token" value="a1B2-c3_D4" /><input name="x" value="y"></form>';
    assert.equal(matchValue(html, 'name="token" value="([^"]+)"'), 'a1B2-c3_D4');
    assert.equal(matchValue(html, 'a1B2-c3_D4'), 'a1B2-c3_D4');
    assert.equal(matchValue(html, 'name="nope" value="([^"]+)"'), undefined);
    assert.equal(matchValue(undefined, '.'), undefined);
  });

  it('a pattern that is not a regular expression is a config error', () => {
    assert.match(matchPatternError('(') ?? '', /not a valid regular expression/);
    assert.match(matchPatternError('') ?? '', /needs a regular expression/);
    assert.equal(matchPatternError('value="([^"]+)"'), undefined);
  });
});
