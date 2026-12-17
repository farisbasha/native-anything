import { maskCaptured } from './captured.js';
import { decodeFlight } from './flight.js';
import { NORMALISERS } from './registry.js';

const JWT = /^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/;
const TS = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;
/** An ISO-like timestamp in a shape the standard pattern does not accept (for example `...:40+00.000000Z`). */
const TS_ODD = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[0-9.+\-:Zz]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_KEY = /^(id|_id|uuid)$|(_id|Id|ID)$/;
const TOKEN_KEY = /(^|_)(access|refresh|auth|session|csrf|api)?_?(token|jwt)$|(Token|Jwt|JWT)$/;
const TS_KEY = /(^|_)(at|time|date|timestamp)$|(At|Time|Date|Timestamp)$/;

// The order is the precedence the comparator always had: tokens, uuids, timestamps, ids, captured values.

NORMALISERS.register({
  id: 'tokens',
  describe: 'JWTs, and any string under a token-like key (access_token, csrfToken, ...) of 8+ characters',
  defaultOn: true,
  string: (v, key) => (JWT.test(v) || (TOKEN_KEY.test(key) && v.length >= 8) ? '<jwt>' : undefined),
  text: (s) => s.replace(/[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '<jwt>'),
});

NORMALISERS.register({
  id: 'uuids',
  describe: 'UUIDs in any string value',
  defaultOn: true,
  string: (v) => (UUID.test(v) ? '<uuid>' : undefined),
  text: (s) => s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>'),
});

/**
 * A timestamp's VALUE differs between runs and is masked; its SHAPE is part of the contract and stays in the token:
 * the digits become 9, so separator (`T` or space), precision (`.999` against none or `.999999`), `Z` against an offset
 * and a date without a time all show. Epoch numbers keep seconds, milliseconds and a fraction apart.
 */
export const tsShape = (v: string): string => `<ts:${v.replace(/\d/g, '9')}>`;
export const epochShape = (v: number): string =>
  `<ts:epoch-${Math.abs(v) >= 1e11 ? 'ms' : 's'}${Number.isInteger(v) ? '' : '-fraction'}>`;

NORMALISERS.register({
  id: 'timestamps',
  describe:
    'ISO dates and times and epoch numbers under a time-like key: the value is masked, the shape stays (<ts:9999-99-99T99:99:99.999Z>, <ts:epoch-s>)',
  defaultOn: true,
  string(v) {
    if ((TS.test(v) && v.length >= 10) || TS_ODD.test(v)) return tsShape(v);
    return undefined;
  },
  number: (v, key) => (TS_KEY.test(key) && v > 1e9 ? epochShape(v) : undefined),
  text: (s) =>
    s.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, (m) => tsShape(m)),
});

NORMALISERS.register({
  id: 'ids',
  describe: 'values under id-like keys (id, _id, userId, ...)',
  defaultOn: true,
  string: (_v, key) => (ID_KEY.test(key) ? '<id>' : undefined),
  number: (_v, key) => (ID_KEY.test(key) ? '<id>' : undefined),
});

NORMALISERS.register({
  id: 'captured',
  describe:
    'values captured from responses during the run (slugs, tokens, ids), replaced by their variable name',
  defaultOn: true,
  string: (v, _key, ctx) => {
    const r = maskCaptured(v, ctx.captured);
    return r === v ? undefined : r; // unchanged: let the rules registered after this one look at it
  },
  text: (s, ctx) => maskCaptured(s, ctx.captured),
});

NORMALISERS.register({
  id: 'flight',
  describe:
    'React Flight bodies (`text/x-component`, what a Next.js server action answers) read as the JSON of the action result: row 0 points at the result row; $undefined, $D dates, $n bigints, $$ and $@ references resolved, hint rows ignored',
  defaultOn: false,
  decode: (text, media) => (media === 'text/x-component' ? decodeFlight(text) : undefined),
});
