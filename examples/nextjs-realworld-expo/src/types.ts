// Response shapes of the Express API (src/types/response.ts of the original, trimmed to what the screens read).
export interface Author {
  id: string;
  username: string;
  image: string;
  bio: string | null;
  following: boolean;
}
export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Author;
  tagList: string[];
  favorited: boolean;
  favoritesCount: number;
}
export interface ArticlesResp {
  articles: ArticleItem[];
  articlesCount: number;
}
export interface CommentItem {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Author;
}
export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  image: string;
}
export interface TagItem {
  id: string;
  name: string;
}
export const ARTICLE_PAGE_LIMIT = 10;
