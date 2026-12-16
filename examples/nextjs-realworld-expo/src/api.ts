import * as SecureStore from 'expo-secure-store';
import { Linking } from 'react-native';

import type { ArticleItem, ArticlesResp, CommentItem, CurrentUser, TagItem } from './types';

/**
 * Client for the Express API (examples/api-nextjs-api-to-express).
 *
 * Auth: the API keeps the NextAuth v4 contract, so login is the same three calls the browser makes:
 * GET /api/auth/csrf (sets the csrf cookie, returns the token), POST /api/auth/callback/credentials with the
 * token and the credentials (form encoded, `json=true`), which answers with a `next-auth.session-token`
 * cookie. React Native has no browser cookie jar worth relying on, so this file keeps the two cookies itself,
 * stores the session one in SecureStore and sends a `Cookie` header on every request (credentials: 'omit').
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:18092').replace(/\/$/, '');

const SESSION_KEY = 'next-auth.session-token';
let session: string | null = null;
let restored = false;
const testBuild = process.env.EXPO_PUBLIC_RWA_FRESH === '1';

export async function restoreSession(): Promise<void> {
  if (restored) return;
  restored = true;
  // Test builds only: a launch link ending in ?rwa_reset=1 starts logged out (the gate's start of every state).
  if (testBuild && (await Linking.getInitialURL())?.includes('rwa_reset=1')) await storeSession(null);
  else session = await SecureStore.getItemAsync(SESSION_KEY);
}

async function storeSession(value: string | null): Promise<void> {
  session = value;
  if (value) await SecureStore.setItemAsync(SESSION_KEY, value);
  else await SecureStore.deleteItemAsync(SESSION_KEY);
}

export const hasSession = () => session !== null;

export class ApiError extends Error {
  constructor(
    public status: number,
    public errors: string[],
  ) {
    super(errors.join(', ') || `HTTP ${status}`);
  }
}

/** `set-cookie` of a React Native response is one comma-joined string; pick one cookie value out of it. */
function cookieValue(setCookie: string | null, name: string): string | null {
  if (!setCookie) return null;
  const m = new RegExp(`(?:^|[,;]\\s*)${name.replace(/[.-]/g, '\\$&')}=([^;,]*)`).exec(setCookie);
  return m ? m[1] : null;
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (session) headers.Cookie = `${SESSION_KEY}=${session}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    credentials: 'omit',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // not JSON: leave null
  }
  if (!res.ok) {
    const errors = (json as { errors?: string[] } | null)?.errors;
    throw new ApiError(res.status, Array.isArray(errors) ? errors : [text.slice(0, 120)]);
  }
  return json as T;
}

export async function login(email: string, password: string): Promise<void> {
  const csrfRes = await fetch(`${API_URL}/api/auth/csrf`, { credentials: 'omit' });
  const csrfToken = ((await csrfRes.json()) as { csrfToken: string }).csrfToken;
  const csrfCookie = cookieValue(csrfRes.headers.get('set-cookie'), 'next-auth.csrf-token');
  const res = await fetch(`${API_URL}/api/auth/callback/credentials`, {
    method: 'POST',
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: `next-auth.csrf-token=${csrfCookie ?? ''}`,
    },
    body: new URLSearchParams({ csrfToken, email, password, json: 'true', callbackUrl: API_URL }).toString(),
  });
  const token = cookieValue(res.headers.get('set-cookie'), SESSION_KEY);
  if (!token) throw new ApiError(res.status, ['Invalid email or password']);
  await storeSession(token);
}

export async function logout(): Promise<void> {
  await storeSession(null);
}

export const register = (user: { username: string; email: string; password: string }) =>
  request<CurrentUser>('/users', 'POST', { user });

export const getMe = () => request<{ user: CurrentUser | null }>('/data/me').then((r) => r.user);
export const getTags = () => request<{ tags: TagItem[] }>('/data/tags').then((r) => r.tags);
export const getArticles = (q: {
  page?: number;
  tag?: string;
  feed?: string;
  author?: string;
  favorited?: string;
}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, String(v));
  return request<ArticlesResp>(`/data/articles?${p}`);
};
export const getArticle = (slug: string) =>
  request<{ article: ArticleItem }>(`/data/articles/${encodeURIComponent(slug)}`).then((r) => r.article);
export const getProfile = (username: string) =>
  request<{ profile: ArticleItem['author'] }>(`/data/profiles/${encodeURIComponent(username)}`).then(
    (r) => r.profile,
  );
export const getComments = (slug: string) =>
  request<{ comments: CommentItem[] }>(`/articles/${encodeURIComponent(slug)}/comments`).then(
    (r) => r.comments,
  );
export const postComment = (slug: string, comment: string) =>
  request<{ comment: CommentItem }>(`/articles/${encodeURIComponent(slug)}/comments`, 'POST', {
    comment,
  }).then((r) => r.comment);
export const deleteComment = (slug: string, id: string) =>
  request<void>(`/articles/${encodeURIComponent(slug)}/comments/${id}`, 'DELETE');
export const setFavorite = (slug: string, on: boolean) =>
  request<ArticleItem>(`/articles/${encodeURIComponent(slug)}/favorite`, on ? 'POST' : 'DELETE');
export const setFollow = (username: string, on: boolean) =>
  request<{ profile: ArticleItem['author'] }>(
    `/profiles/${encodeURIComponent(username)}/follow`,
    on ? 'POST' : 'DELETE',
  );
export const saveArticle = (
  article: { title: string; description: string; body: string; tagList: string[] },
  slug?: string,
) =>
  request<{ article: ArticleItem }>(slug ? `/articles/${slug}` : '/articles', slug ? 'PUT' : 'POST', {
    article,
  });
export const deleteArticle = (slug: string) =>
  request<void>(`/articles/${encodeURIComponent(slug)}`, 'DELETE');
export const saveUser = (user: Record<string, string | undefined>) =>
  request<{ user: CurrentUser }>('/user', 'PUT', { user });
