// Port of the Angular services (ArticlesService, CommentsService, ProfileService, TagsService, UserService.http calls), the
// apiInterceptor (prefix), tokenInterceptor (Authorization header) and errorInterceptor (error shape { errors, status }).
const API = `${import.meta.env.VITE_API_HOST ?? ''}/api`;
const TOKEN_KEY = 'jwtToken'; // JwtService

export const jwt = {
  get: () => window.localStorage.getItem(TOKEN_KEY),
  save: (token: string) => window.localStorage.setItem(TOKEN_KEY, token),
  destroy: () => window.localStorage.removeItem(TOKEN_KEY),
};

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
  id: string;
  body: string;
  createdAt: string;
  author: Profile;
}
export interface User {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}
export interface ArticleListConfig {
  type: string;
  filters: { tag?: string; author?: string; favorited?: string; limit?: number; offset?: number };
}
export type Errors = { errors: Record<string, string | string[]> };
/** What every failed request rejects with (errorInterceptor): the body's `errors` and the HTTP status. */
export type ApiError = Errors & { status: number };

async function request<T>(method: string, path: string, body?: unknown, params?: Record<string, unknown>): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) qs.set(k, String(v));
  const token = jwt.get();
  let res: Response;
  try {
    res = await fetch(`${API}${path}${qs.size ? `?${qs}` : ''}`, {
      method,
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(token ? { Authorization: `Token ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw { errors: { network: ['Unable to connect. Please check your internet connection.'] }, status: 0 } satisfies ApiError;
  }
  const data = await res.json().catch(() => undefined);
  if (!res.ok) {
    const shaped =
      data && typeof data === 'object' && 'errors' in data
        ? data
        : { errors: { network: ['Unable to connect. Please check your internet connection.'] } };
    throw { ...shaped, status: res.status } satisfies ApiError;
  }
  return data as T;
}

export const api = {
  login: (user: { email: string; password: string }) => request<{ user: User }>('POST', '/users/login', { user }),
  register: (user: { username: string; email: string; password: string }) =>
    request<{ user: User }>('POST', '/users', { user }),
  currentUser: () => request<{ user: User }>('GET', '/user'),
  updateUser: (user: Partial<User>) => request<{ user: User }>('PUT', '/user', { user }),

  queryArticles: (config: ArticleListConfig) =>
    request<{ articles: Article[]; articlesCount: number }>(
      'GET',
      `/articles${config.type === 'feed' ? '/feed' : ''}`,
      undefined,
      config.filters,
    ),
  getArticle: (slug: string) => request<{ article: Article }>('GET', `/articles/${slug}`).then((d) => d.article),
  createArticle: (article: Partial<Article>) =>
    request<{ article: Article }>('POST', '/articles', { article }).then((d) => d.article),
  updateArticle: (article: Partial<Article>) =>
    request<{ article: Article }>('PUT', `/articles/${article.slug}`, { article }).then((d) => d.article),
  deleteArticle: (slug: string) => request<void>('DELETE', `/articles/${slug}`),
  favorite: (slug: string) => request<{ article: Article }>('POST', `/articles/${slug}/favorite`, {}),
  unfavorite: (slug: string) => request<void>('DELETE', `/articles/${slug}/favorite`),

  getComments: (slug: string) =>
    request<{ comments: Comment[] }>('GET', `/articles/${slug}/comments`).then((d) => d.comments),
  addComment: (slug: string, body: string) =>
    request<{ comment: Comment }>('POST', `/articles/${slug}/comments`, { comment: { body } }).then((d) => d.comment),
  deleteComment: (id: string, slug: string) => request<void>('DELETE', `/articles/${slug}/comments/${id}`),

  getProfile: (username: string) =>
    request<{ profile: Profile }>('GET', `/profiles/${encodeURIComponent(username)}`).then((d) => d.profile),
  follow: (username: string) =>
    request<{ profile: Profile }>('POST', `/profiles/${encodeURIComponent(username)}/follow`, {}).then((d) => d.profile),
  unfollow: (username: string) =>
    request<{ profile: Profile }>('DELETE', `/profiles/${encodeURIComponent(username)}/follow`).then((d) => d.profile),

  getTags: () => request<{ tags: string[] }>('GET', '/tags').then((d) => d.tags),
};
