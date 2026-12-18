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
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface User {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface Comment {
  id: number;
  createdAt: string;
  body: string;
  author: Profile;
}

/** The RealWorld API's error object: `{ errors: { field: [message] } }`. */
export type Errors = Record<string, string[]>;

/** `listConfig` of the original: shared by the home page or the profile and the list (a two-way `=` binding). */
export interface ListConfig {
  type?: 'all' | 'feed';
  filters?: { tag?: string; author?: string; favorited?: string };
  currentPage?: number;
  totalPages?: number;
}
