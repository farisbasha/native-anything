// The original's requests go to json-server at a fixed address (ajax.06) with `$.ajax`. What `$.ajax` sends is kept: an object
// `data` is form-encoded (application/x-www-form-urlencoded), a string `data` with `contentType: 'application/json'` is sent as
// it is, a GET has no body (ajax.02). `$.ajax` calls `success` only for a 2xx answer whose body parses; the original passes no
// `error`, so a failed request does nothing (ajax.01): `request` resolves to undefined then.
export const API = 'http://localhost:3000';

export interface Job {
  id: number | string;
  title: string;
  description: string;
  company: string;
  job_type: string;
  industry: string;
  amount: string;
  location: string;
  posted_date: string;
  posted_by?: number | string;
}
export interface User {
  id: number;
  firstName: string;
  lastName: string;
  userName: string;
  password: string;
  is_admin: boolean;
}

// jQuery.param for a flat object: keys in insertion order, spaces as "+"
const param = (o: Record<string, unknown>) =>
  Object.entries(o)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v ?? ''))}`.replace(/%20/g, '+'))
    .join('&');

export async function request<T>(
  method: string,
  path: string,
  data?: Record<string, unknown> | string,
  json = false,
): Promise<T | undefined> {
  const headers: Record<string, string> = { Accept: '*/*' };
  let body: string | undefined;
  if (data !== undefined && method !== 'GET') {
    body = typeof data === 'string' ? data : param(data);
    headers['Content-Type'] = json ? 'application/json' : 'application/x-www-form-urlencoded; charset=UTF-8';
  }
  try {
    const res = await fetch(API + path, { method, headers, body });
    if (!res.ok) return undefined;
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}

/** The signed-in user, kept by the original in localStorage under `jsonServerUser`. */
export const storedUser = (): User | null => {
  try {
    return JSON.parse(localStorage.getItem('jsonServerUser') ?? 'null');
  } catch {
    return null;
  }
};
