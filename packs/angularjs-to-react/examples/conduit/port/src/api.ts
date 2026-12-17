// Every request of the original goes through `$http` and one interceptor (config/auth.interceptor.js): the token header on
// API calls, and on a 401 the token is dropped and the page reloads. `$http` rejects any status outside 200-299 with the
// parsed body in `err.data`; the callers read `err.data.errors`. This module does the same for fetch (http.01, http.02).
const API = `${import.meta.env.VITE_API_HOST ?? 'http://127.0.0.1:18095'}/api`;
const JWT_KEY = 'jwtToken';

export const jwt = {
  get: (): string | null => localStorage.getItem(JWT_KEY),
  save: (t: string) => localStorage.setItem(JWT_KEY, t),
  destroy: () => localStorage.removeItem(JWT_KEY),
};

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly data: { errors?: Record<string, string[]> } | null,
  ) {
    super(`HTTP ${status}`);
  }
}

// `$http` serialises `params` with the keys sorted and drops undefined and null values.
function query(params?: Record<string, unknown>): string {
  if (!params) return '';
  const keys = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null)
    .sort();
  if (!keys.length) return '';
  return `?${keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`).join('&')}`;
}

export async function http<T>(
  method: string,
  path: string,
  opts: { data?: unknown; params?: Record<string, unknown> } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json, text/plain, */*' };
  const token = jwt.get();
  if (token) headers.Authorization = `Token ${token}`;
  if (opts.data !== undefined) headers['Content-Type'] = 'application/json;charset=utf-8';
  const res = await fetch(API + path + query(opts.params), {
    method,
    headers,
    body: opts.data === undefined ? undefined : JSON.stringify(opts.data),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (res.status === 401) {
    jwt.destroy();
    window.location.reload();
  }
  if (!res.ok) throw new HttpError(res.status, data as HttpError['data']);
  return data as T;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}
export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}
export interface Comment {
  id: number;
  body: string;
  createdAt: string;
  author: Profile;
}
export interface User {
  email: string;
  username: string;
  bio: string | null;
  image: string | null;
  token: string;
}

export interface ListConfig {
  type: 'all' | 'feed';
  filters?: { tag?: string; author?: string; favorited?: string };
  currentPage?: number;
}

export const Articles = {
  query: (config: ListConfig, limit: number, page: number) =>
    http<{ articles: Article[]; articlesCount: number }>('GET', `/articles${config.type === 'feed' ? '/feed' : ''}`, {
      params: { ...config.filters, limit, offset: limit * (page - 1) },
    }),
  get: (slug: string) => http<{ article: Article }>('GET', `/articles/${slug}`).then((r) => r.article),
  destroy: (slug: string) => http('DELETE', `/articles/${slug}`),
  save: (article: Partial<Article>) => {
    const { slug, ...rest } = article;
    return slug
      ? http<{ article: Article }>('PUT', `/articles/${slug}`, { data: { article: rest } }).then((r) => r.article)
      : http<{ article: Article }>('POST', '/articles', { data: { article } }).then((r) => r.article);
  },
  favorite: (slug: string) => http('POST', `/articles/${slug}/favorite`),
  unfavorite: (slug: string) => http('DELETE', `/articles/${slug}/favorite`),
};

export const Comments = {
  getAll: (slug: string) => http<{ comments: Comment[] }>('GET', `/articles/${slug}/comments`).then((r) => r.comments),
  add: (slug: string, body: string) =>
    http<{ comment: Comment }>('POST', `/articles/${slug}/comments`, { data: { comment: { body } } }).then((r) => r.comment),
  destroy: (id: number, slug: string) => http('DELETE', `/articles/${slug}/comments/${id}`),
};

export const Profiles = {
  get: (username: string) => http<{ profile: Profile }>('GET', `/profiles/${username}`).then((r) => r.profile),
  follow: (username: string) => http('POST', `/profiles/${username}/follow`),
  unfollow: (username: string) => http('DELETE', `/profiles/${username}/follow`),
};

export const Tags = { getAll: () => http<{ tags: string[] }>('GET', '/tags').then((r) => r.tags) };
