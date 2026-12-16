/** Row shapes (Django: the models of the three apps and jwt_ninja). Timestamps are already formatted by db.ts. */
export interface UserRow {
  id: number;
  password: string;
  is_active: boolean;
  date_joined: string;
  email: string;
  username: string;
  bio: string;
  image: string | null;
}
export interface ArticleRow {
  id: number;
  author_id: number;
  title: string;
  summary: string;
  content: string;
  created: string;
  updated: string;
  slug: string;
}
export interface CommentRow {
  id: number;
  article_id: number;
  author_id: number;
  content: string;
  created: string;
  updated: string;
  deleted_at: string | null;
}
export interface SessionRow {
  id: string;
  expired_at: string | null;
}
