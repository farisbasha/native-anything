import { createHash } from 'node:crypto';
import type { FormSpec } from '../types.js';

/** A built multipart body: the bytes that go on the wire and a readable copy for reports (binary parts summarised). */
export interface MultipartBody {
  bytes: Uint8Array;
  contentType: string;
  /** What reports show as the request body. */
  display: string;
}

/** The boundary is a function of the request id, so the same request is the same bytes on every run and on both sides. */
export function boundaryFor(requestId: string): string {
  return `----rwa-${createHash('sha1').update(requestId).digest('hex').slice(0, 24)}`;
}

/** Header parameter value: quotes and line breaks are percent-encoded (what browsers do). */
const q = (s: string) => s.replace(/"/g, '%22').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/** Strict base64 (standard alphabet, padding required where needed). Exported for the config validator. */
export const isBase64 = (s: string) => /^[A-Za-z0-9+/]*={0,2}$/.test(s) && s.length % 4 === 0;

/**
 * Builds a multipart/form-data body. `form` has its variables already substituted. Fields come first in the order
 * written, then files in the order written, then `trailingFields`; lines end in CRLF exactly; the body ends with `--boundary--\r\n`.
 */
export function buildMultipart(form: FormSpec, requestId: string): MultipartBody {
  const boundary = boundaryFor(requestId);
  const parts: Buffer[] = [];
  const shown: string[] = [];
  const add = (head: string, content: Buffer, preview: string) => {
    parts.push(Buffer.from(`--${boundary}\r\n${head}\r\n\r\n`, 'utf8'), content, Buffer.from('\r\n', 'utf8'));
    shown.push(`--${boundary}\r\n${head}\r\n\r\n${preview}\r\n`);
  };
  for (const [name, value] of Object.entries(form.fields ?? {}))
    add(`Content-Disposition: form-data; name="${q(name)}"`, Buffer.from(value, 'utf8'), value);
  for (const f of form.files ?? []) {
    const head = `Content-Disposition: form-data; name="${q(f.field)}"; filename="${q(f.filename)}"\r\nContent-Type: ${
      f.contentType ?? 'application/octet-stream'
    }`;
    if (f.base64 !== undefined) {
      const bin = Buffer.from(f.base64, 'base64');
      add(head, bin, `<${bin.length} bytes binary>`);
    } else add(head, Buffer.from(f.text ?? '', 'utf8'), f.text ?? '');
  }
  for (const [name, value] of Object.entries(form.trailingFields ?? {}))
    add(`Content-Disposition: form-data; name="${q(name)}"`, Buffer.from(value, 'utf8'), value);
  parts.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
  shown.push(`--${boundary}--\r\n`);
  return {
    bytes: new Uint8Array(Buffer.concat(parts)),
    contentType: `multipart/form-data; boundary=${boundary}`,
    display: shown.join(''),
  };
}
