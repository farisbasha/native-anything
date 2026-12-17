// Port of src/services/{index,api}.ts. The Vue app uses a swagger-generated client; a small typed fetch wrapper is enough.
export const limit = 10;
const API_HOST = String(import.meta.env.VITE_API_HOST ?? '');

export interface Profile {
  username: string;
  bio: string | null;
  image: string;
  following: boolean;
}
export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}
export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}
export interface User {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}
export interface ArticlesPage {
  articles: Article[];
  articlesCount: number;
}

export class FetchError extends Error {
  constructor(
    readonly status: number,
    readonly errors?: Record<string, string[]>,
  ) {
    super(`HTTP ${status}`);
  }
}

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};

async function request<T>(method: string, path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== '') qs.set(k, String(v));
  const res = await fetch(`${API_HOST}/api${path}${qs.size ? `?${qs}` : ''}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new FetchError(res.status, data?.errors);
  return data as T;
}

export const pageToOffset = (page = 1, localLimit = limit) => ({ limit: localLimit, offset: (page - 1) * localLimit });

export const api = {
  login: (user: { email: string; password: string }) => request<{ user: User }>('POST', '/users/login', { user }),
  register: (user: { username: string; email: string; password: string }) =>
    request<{ user: User }>('POST', '/users', { user }),
  updateUser: (user: Record<string, unknown>) => request<{ user: User }>('PUT', '/user', { user }),
  getProfile: (username: string) => request<{ profile: Profile }>('GET', `/profiles/${username}`),
  follow: (username: string) => request<{ profile: Profile }>('POST', `/profiles/${username}/follow`),
  unfollow: (username: string) => request<{ profile: Profile }>('DELETE', `/profiles/${username}/follow`),
  getArticles: (q: Record<string, unknown>) => request<ArticlesPage>('GET', '/articles', undefined, q),
  getFeed: (q: Record<string, unknown>) => request<ArticlesPage>('GET', '/articles/feed', undefined, q),
  getArticle: (slug: string) => request<{ article: Article }>('GET', `/articles/${slug}`),
  createArticle: (article: unknown) => request<{ article: Article }>('POST', '/articles', { article }),
  updateArticle: (slug: string, article: unknown) => request<{ article: Article }>('PUT', `/articles/${slug}`, { article }),
  deleteArticle: (slug: string) => request<unknown>('DELETE', `/articles/${slug}`),
  getComments: (slug: string) => request<{ comments: Comment[] }>('GET', `/articles/${slug}/comments`),
  createComment: (slug: string, body: string) =>
    request<{ comment: Comment }>('POST', `/articles/${slug}/comments`, { comment: { body } }),
  deleteComment: (slug: string, id: number) => request<unknown>('DELETE', `/articles/${slug}/comments/${id}`),
  favorite: (slug: string) => request<{ article: Article }>('POST', `/articles/${slug}/favorite`),
  unfavorite: (slug: string) => request<{ article: Article }>('DELETE', `/articles/${slug}/favorite`),
  getTags: () => request<{ tags: string[] }>('GET', '/tags'),
};
