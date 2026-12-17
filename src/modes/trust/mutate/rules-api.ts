import type { Operator, Rule } from './types.js';

/** The ten classes of porting mistake planted in an API port (JavaScript or TypeScript source). */
export const API_OPERATORS: Operator[] = [
  {
    id: 'status-code',
    family: 'api',
    mistake: 'a handler answers with the wrong HTTP status code',
    probe:
      'compare the status of every corpus request exactly (no 2xx/4xx grouping) and add one request per status the original can answer',
  },
  {
    id: 'missing-field',
    family: 'api',
    mistake: 'a field of the response (or of a stored row) is not written',
    probe:
      'for each endpoint with a response body, assert the key set of the original, and read back what a write stored',
  },
  {
    id: 'null-vs-missing',
    family: 'api',
    mistake: 'a value that was null (or false) is left out of the JSON instead',
    probe: 'keep nullEqualsMissing off and add requests whose result has an empty optional field',
  },
  {
    id: 'pagination-off-by-one',
    family: 'api',
    mistake: 'the page size, limit or offset is one too many or too few',
    probe: 'request a page 2 and a page past the end with limit and offset set, not only the defaults',
  },
  {
    id: 'date-format',
    family: 'api',
    mistake: 'a timestamp is written in another format or zone',
    probe: 'compare timestamp fields by format (regex per field) in the normaliser, not only by "is a date"',
  },
  {
    id: 'missing-auth',
    family: 'api',
    mistake: 'an authentication or ownership check is left out',
    probe:
      'add the anonymous and the other-user role to the access matrix for the endpoint, with a write trial',
  },
  {
    id: 'error-body',
    family: 'api',
    mistake: 'an error answers with a different JSON shape or message',
    probe: 'add a probe that makes each error path fire and compare the whole error body',
  },
  {
    id: 'dropped-header',
    family: 'api',
    mistake: 'a response header the original sends is not sent',
    probe:
      'compare the headers the original sends (content-type, CORS, cache) and add a request with an Origin header',
  },
  {
    id: 'number-as-string',
    family: 'api',
    mistake: 'a number is serialised as a string',
    probe: 'compare JSON types of every field, not only their printed value',
  },
  {
    id: 'sort-order',
    family: 'api',
    mistake: 'a list comes back in another order',
    probe: 'seed two or more rows with distinct timestamps before every list request and compare array order',
  },
];

// the running port: source files, not tests, migrations or build output
const SRC = /\.(?:js|ts|mjs|cjs)$/;
const anyCode = new RegExp(
  `^(?!.*(?:^|/)(?:test|tests|migrations|node_modules|dist)/)(?!.*\\.test\\.).*${SRC.source}`,
);

const STATUS_SWAP: Record<string, string> = {
  '200': '201',
  '201': '200',
  '204': '200',
  '400': '422',
  '401': '403',
  '403': '401',
  '404': '400',
  '409': '422',
  '422': '400',
};
const swapStatus = (n: string) => STATUS_SWAP[n] ?? null;

/** Keys that appear in a Conduit-style response; deleting one of these lines is a "missing field". */
const FIELD =
  '(?:slug|title|description|body|createdAt|updatedAt|favorited|favoritesCount|tagList|author|following|bio|image|username|token)';

export const API_RULES: Rule[] = [
  // status-code
  {
    id: 'status-call',
    operator: 'status-code',
    files: anyCode,
    pattern: /(\.status\(\s*)(\d{3})(\s*\))/g,
    replace: (m) => (swapStatus(m[2]) ? `${m[1]}${swapStatus(m[2])}${m[3]}` : null),
  },
  {
    id: 'status-property',
    operator: 'status-code',
    files: anyCode,
    pattern: /(\bstatus:\s*)(\d{3})\b/g,
    replace: (m) => (swapStatus(m[2]) ? `${m[1]}${swapStatus(m[2])}` : null),
  },
  {
    id: 'status-decorator',
    operator: 'status-code',
    files: anyCode,
    pattern: /(@HttpCode\(\s*)(\d{3})(\s*\))/g,
    replace: (m) => (swapStatus(m[2]) ? `${m[1]}${swapStatus(m[2])}${m[3]}` : null),
  },
  {
    id: 'status-json-arg',
    operator: 'status-code',
    files: anyCode,
    pattern: /(\bc\.(?:json|html)\([^\n]*,\s*)(\d{3})(\))/g,
    replace: (m) => (swapStatus(m[2]) ? `${m[1]}${swapStatus(m[2])}${m[3]}` : null),
  },
  {
    id: 'status-error-helper',
    operator: 'status-code',
    files: anyCode,
    pattern: /(\berrors\(\s*)(\d{3})\b/g,
    replace: (m) => (swapStatus(m[2]) ? `${m[1]}${swapStatus(m[2])}` : null),
  },

  // missing-field
  {
    id: 'field-assignment',
    operator: 'missing-field',
    files: anyCode,
    pattern:
      /^[ \t]*[\w.]+\.dataValues\.(?:favorited|favoritesCount|following|followersCount|tagList|author)\s*=\s*[^\n;]*;[ \t]*\n/gm,
    replace: () => '',
  },
  {
    id: 'field-property-line',
    operator: 'missing-field',
    // not the database or test configuration
    files: new RegExp(`^(?!(?:.*/)?config(?:uration)?/)${anyCode.source.slice(1)}`),
    pattern: new RegExp(`^[ \\t]*${FIELD}\\s*:\\s*[^\\n{\\[]*,[ \\t]*\\n`, 'gm'),
    replace: () => '',
  },
  {
    id: 'field-inline-pair',
    operator: 'missing-field',
    files: anyCode,
    pattern: /,\s*(?:articlesCount|commentsCount):\s*[^,{}\n]+(?=\s*\})/g,
    replace: () => '',
  },

  // null-vs-missing
  {
    id: 'null-fallback',
    operator: 'null-vs-missing',
    files: anyCode,
    pattern: /(\|\||\?\?)\s*null\b/g,
    replace: (m) => `${m[1]} undefined`,
  },
  {
    id: 'false-default',
    operator: 'null-vs-missing',
    files: anyCode,
    pattern: /(\?\s*[\w.]+\s*:\s*)false(\s*;)/g,
    replace: (m) => `${m[1]}undefined${m[2]}`,
  },

  // pagination-off-by-one
  {
    id: 'page-default',
    operator: 'pagination-off-by-one',
    files: anyCode,
    pattern: /(\blimit\s*=\s*)(\d+)\b/g,
    replace: (m) => `${m[1]}${Number(m[2]) + 1}`,
  },
  {
    id: 'page-default-arg',
    operator: 'pagination-off-by-one',
    files: anyCode,
    pattern: /(intParam\(c,\s*'limit'[^\n]*?,\s*)(\d+)(\))/g,
    replace: (m) => `${m[1]}${Number(m[2]) + 1}${m[3]}`,
  },
  {
    id: 'offset-expression',
    operator: 'pagination-off-by-one',
    files: anyCode,
    pattern: /\boffset:\s*offset\s*\*\s*limit\b/g,
    replace: (m) => `${m[0]} + 1`,
  },
  {
    id: 'offset-call',
    operator: 'pagination-off-by-one',
    files: anyCode,
    pattern: /(\.offset\(\s*)offset(\s*\))/g,
    replace: (m) => `${m[1]}offset + 1${m[2]}`,
  },
  {
    id: 'limit-parse',
    operator: 'pagination-off-by-one',
    files: anyCode,
    pattern: /\blimit:\s*parseInt\(limit\)/g,
    replace: (m) => `${m[0]} - 1`,
  },

  // date-format
  {
    id: 'date-no-millis',
    operator: 'date-format',
    files: anyCode,
    pattern: /(\b(?:createdAt|updatedAt):\s*)([\w.]+\.(?:created|updated))\b/g,
    replace: (m) => `${m[1]}new Date(${m[2]}).toISOString().slice(0, 19)`,
  },
  {
    id: 'date-model-json',
    operator: 'date-format',
    files: /(?:^|\/)(?:Article|Comment)\.js$/,
    pattern: /(toJSON\(\)\s*\{\s*return\s*\{\s*)(\.\.\.this\.get\(\),)/g,
    replace: (m) =>
      `${m[1]}${m[2]}\n        createdAt: this.createdAt?.toUTCString(),\n        updatedAt: this.updatedAt?.toUTCString(),`,
  },

  // missing-auth
  {
    id: 'auth-check-line',
    operator: 'missing-auth',
    files: anyCode,
    pattern: /^[ \t]*if \(!loggedUser\) throw new UnauthorizedError\(\);[ \t]*\n/gm,
    replace: () => '',
  },
  {
    id: 'auth-mode',
    operator: 'missing-auth',
    files: anyCode,
    pattern: /(\bauth:\s*)'required'/g,
    replace: (m) => `${m[1]}'none'`,
  },
  {
    id: 'auth-guard',
    operator: 'missing-auth',
    files: anyCode,
    pattern: /^[ \t]*@UseGuards\([^)\n]*\)[ \t]*\n/gm,
    replace: () => '',
  },
  {
    id: 'auth-middleware',
    operator: 'missing-auth',
    files: anyCode,
    pattern: /(\bapp\.(?:get|post|put|delete)\("[^"\n]+",\s*)verifyToken,\s*/g,
    replace: (m) => m[1],
  },

  // error-body
  {
    id: 'error-envelope',
    operator: 'error-body',
    files: anyCode,
    pattern: /\{\s*errors:\s*\{\s*body:\s*\[([^\]\n]*)\]\s*\}\s*\}/g,
    replace: (m) => `{ error: ${m[1]} }`,
  },
  {
    id: 'error-helper-key',
    operator: 'error-body',
    files: anyCode,
    pattern: /(new Reply\(status,\s*\{\s*)errors(:\s*errs\s*\})/g,
    replace: (m) => `${m[1]}error${m[2]}`,
  },
  {
    id: 'error-message-case',
    operator: 'error-body',
    files: anyCode,
    pattern: /\[('|")(not found)\1\]/g,
    replace: (m) => `[${m[1]}Not found${m[1]}]`,
  },

  // dropped-header
  {
    id: 'header-call',
    operator: 'dropped-header',
    files: anyCode,
    pattern: /^[ \t]*(?:c\.res\.headers\.set|res\.setHeader|res\.header|c\.header)\([^\n]*\);[ \t]*\n/gm,
    replace: () => '',
  },
  {
    id: 'header-entry',
    operator: 'dropped-header',
    files: anyCode,
    pattern: /^[ \t]*"(?:Access-Control-Allow-Methods|Content-Length)":\s*[^\n]*,[ \t]*\n/gm,
    replace: () => '',
  },
  {
    id: 'content-type-call',
    operator: 'dropped-header',
    files: anyCode,
    pattern: /\.type\((?:"[^"\n]*"|'[^'\n]*')\)/g,
    replace: () => '',
  },

  // number-as-string
  {
    id: 'count-property',
    operator: 'number-as-string',
    files: anyCode,
    pattern: /(\b(?:articlesCount|favoritesCount|followersCount):\s*)([^,{}\n]+?)(\s*[,}])/g,
    replace: (m) => `${m[1]}String(${m[2]})${m[3]}`,
  },
  {
    id: 'count-assignment',
    operator: 'number-as-string',
    files: anyCode,
    pattern: /(\.dataValues\.(?:favoritesCount|followersCount)\s*=\s*)(\w+)(;)/g,
    replace: (m) => `${m[1]}String(${m[2]})${m[3]}`,
  },

  // sort-order
  {
    id: 'order-sequelize',
    operator: 'sort-order',
    files: anyCode,
    pattern: /(["'])DESC\1/g,
    replace: (m) => `${m[1]}ASC${m[1]}`,
  },
  {
    id: 'order-knex',
    operator: 'sort-order',
    files: anyCode,
    pattern: /(\.orderBy\([^\n)]*?,\s*)(['"])desc\2/g,
    replace: (m) => `${m[1]}${m[2]}asc${m[2]}`,
  },
  {
    id: 'order-sorted-list',
    operator: 'sort-order',
    files: anyCode,
    pattern: /\.slice\(\)\.sort\(byCodePoint\)/g,
    replace: () => '.slice()',
  },
];
