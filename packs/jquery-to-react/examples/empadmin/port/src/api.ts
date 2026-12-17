// The original's requests: `$.ajax` to json-server at a fixed address (ajax.06). An object `data` is form-encoded (ajax.02);
// with `dataType: 'json'` jQuery calls `success` only for a 2xx answer whose body parses, without `dataType` (the delete) for any
// 2xx answer. The original's error branches are kept by the callers.
export const API = 'http://localhost:5000';

export interface Emp {
  id: number | string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
}

// jQuery.param for a flat object: keys in insertion order, spaces as "+"
const param = (o: Record<string, unknown>) =>
  Object.entries(o)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v ?? ''))}`.replace(/%20/g, '+'))
    .join('&');

/** Resolves to the parsed body, `true` for a 2xx answer that is not read (`raw`), undefined when `$.ajax` would call `error`. */
export async function request<T>(method: string, path: string, data?: Record<string, unknown>, raw = false): Promise<T | true | undefined> {
  const headers: Record<string, string> = { Accept: raw ? '*/*' : 'application/json, text/javascript, */*; q=0.01' };
  let body: string | undefined;
  if (data !== undefined && method !== 'GET') {
    body = param(data);
    headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
  }
  try {
    const res = await fetch(API + path, { method, headers, body });
    if (!res.ok) return undefined;
    if (raw) return true;
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}
