import net from 'node:net';
import type { SinkEvent } from '../types.js';

/** Decodes RFC 2047 encoded words (`=?utf-8?B?...?=`, `=?utf-8?Q?...?=`) in header values. */
export function decodeWords(s: string): string {
  return s.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_m, _cs: string, enc: string, text: string) => {
    if (enc.toLowerCase() === 'b') return Buffer.from(text, 'base64').toString('utf8');
    return decodeQp(text.replace(/_/g, ' '));
  });
}

export function decodeQp(s: string): string {
  const bytes: number[] = [];
  const t = s.replace(/=\r?\n/g, '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(t.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(t.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(...Buffer.from(t[i], 'utf8'));
  }
  return Buffer.from(bytes).toString('utf8');
}

function headers(block: string): Record<string, string> {
  const h: Record<string, string> = {};
  const unfolded = block.replace(/\r?\n[ \t]+/g, ' ');
  for (const line of unfolded.split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) h[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return h;
}

function decodeBody(body: string, encoding: string | undefined): string {
  const e = (encoding ?? '').toLowerCase();
  if (e === 'base64') return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  if (e === 'quoted-printable') return decodeQp(body);
  return body;
}

/** Parses a raw RFC 822 message into subject, recipients and the plain-text body (multipart: first text/plain). */
export function parseMessage(raw: string): { subject: string; to: string[]; from?: string; text: string } {
  const split = raw.search(/\r?\n\r?\n/);
  const head = split >= 0 ? raw.slice(0, split) : raw;
  const body = split >= 0 ? raw.slice(split).replace(/^\r?\n\r?\n/, '') : '';
  const h = headers(head);
  const ct = h['content-type'] ?? '';
  let text = decodeBody(body, h['content-transfer-encoding']);
  const b = /boundary="?([^";]+)"?/i.exec(ct);
  if (/multipart/i.test(ct) && b) {
    const parts = body.split(`--${b[1]}`).slice(1);
    for (const part of parts) {
      const ps = part.search(/\r?\n\r?\n/);
      if (ps < 0) continue;
      const ph = headers(part.slice(0, ps));
      if (/text\/plain/i.test(ph['content-type'] ?? 'text/plain')) {
        text = decodeBody(
          part
            .slice(ps)
            .replace(/^\r?\n\r?\n/, '')
            .replace(/\r?\n--\s*$/, ''),
          ph['content-transfer-encoding'],
        );
        break;
      }
    }
  }
  return {
    subject: decodeWords(h.subject ?? ''),
    to: (h.to ?? '')
      .split(',')
      .map((x) => /<([^>]+)>/.exec(x)?.[1] ?? x.trim())
      .filter(Boolean),
    from: h.from ? (/<([^>]+)>/.exec(h.from)?.[1] ?? h.from) : undefined,
    text: text.replace(/\r\n/g, '\n').trim(),
  };
}

/** A tiny SMTP server that accepts every message and records it. No relaying, no TLS, no auth checks. */
export class SmtpSink {
  private server = net.createServer((sock) => this.handle(sock));
  private sockets = new Set<net.Socket>();
  events: SinkEvent[] = [];
  port = 0;

  async start(host = '127.0.0.1', port = 0): Promise<number> {
    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(port, host, resolve);
    });
    this.port = (this.server.address() as net.AddressInfo).port;
    return this.port;
  }

  stop(): Promise<void> {
    for (const s of this.sockets) s.destroy();
    return new Promise((r) => this.server.close(() => r()));
  }

  private handle(sock: net.Socket): void {
    this.sockets.add(sock);
    sock.on('close', () => this.sockets.delete(sock));
    sock.setEncoding('utf8');
    const w = (s: string) => sock.write(`${s}\r\n`);
    w('220 rwa-sink ESMTP');
    let buf = '';
    let data: string[] | undefined;
    let from = '';
    let rcpt: string[] = [];
    const line = (l: string) => {
      if (data) {
        if (l === '.') {
          const m = parseMessage(data.map((x) => (x.startsWith('..') ? x.slice(1) : x)).join('\r\n'));
          this.events.push({
            kind: 'email',
            from: from || m.from,
            to: rcpt.length ? rcpt : m.to,
            subject: m.subject,
            text: m.text,
          });
          data = undefined;
          from = '';
          rcpt = [];
          w('250 queued');
        } else data.push(l);
        return;
      }
      const u = l.toUpperCase();
      if (u.startsWith('EHLO')) {
        sock.write('250-rwa-sink\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
      } else if (u.startsWith('HELO')) w('250 rwa-sink');
      else if (u.startsWith('AUTH')) w('235 ok');
      else if (u.startsWith('MAIL FROM')) {
        from = /<([^>]*)>/.exec(l)?.[1] ?? l.slice(10).trim();
        w('250 ok');
      } else if (u.startsWith('RCPT TO')) {
        rcpt.push(/<([^>]*)>/.exec(l)?.[1] ?? l.slice(8).trim());
        w('250 ok');
      } else if (u === 'DATA') {
        data = [];
        w('354 end with <CRLF>.<CRLF>');
      } else if (u === 'RSET') {
        from = '';
        rcpt = [];
        w('250 ok');
      } else if (u === 'QUIT') {
        w('221 bye');
        sock.end();
      } else w('250 ok');
    };
    sock.on('data', (d: string) => {
      buf += d;
      let i = buf.indexOf('\r\n');
      while (i >= 0) {
        line(buf.slice(0, i));
        buf = buf.slice(i + 2);
        i = buf.indexOf('\r\n');
      }
    });
    sock.on('error', () => {});
  }
}
