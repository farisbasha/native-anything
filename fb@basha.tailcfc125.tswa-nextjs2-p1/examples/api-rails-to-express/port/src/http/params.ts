import type { Request } from 'express';
import qs from 'qs';
import { BadRequest } from '../rails.js';

export type Params = Record<string, any>;

const JSON_TYPES = new Set(['application/json', 'text/x-json', 'application/jsonrequest']);

/** Rack's query parser: `a[]=1&a[]=2` is an Array, `a[b]=c` a Hash, a repeated key keeps the last value. */
function parseQuery(s: string): Params {
  return qs.parse(s, { duplicates: 'last', depth: 100, parameterLimit: 4096, arrayLimit: 0, allowSparse: false }) as Params;
}

/**
 * `params` of a Rails request: query string, then the request body (JSON or form), then the route's own parameters.
 * An invalid JSON body is an ActionDispatch::Http::Parameters::ParseError (a 400 page).
 */
export function buildParams(req: Request): Params {
  const raw = req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
  const params: Params = parseQuery(raw);
  const type = String(req.headers['content-type'] ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const body: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const text = body.toString('utf8');
  if (JSON_TYPES.has(type)) {
    if (text.trim() !== '') {
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        throw new BadRequest('Error occurred while parsing request parameters');
      }
      if (data && typeof data === 'object' && !Array.isArray(data)) Object.assign(params, data);
      else params._json = data;
    }
  } else if (type === 'application/x-www-form-urlencoded') {
    Object.assign(params, parseQuery(text));
  }
  Object.assign(params, req.params);
  return params;
}
