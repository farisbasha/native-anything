/** Row shapes (Laravel: app/Models/*). */
export interface UserRow {
  id: number;
  email: string;
  password: string;
  username: string;
  bio: string | null;
  image: string | null;
  created_at: string | null;
  updated_at: string | null;
}
export interface ArticleRow {
  id: number;
  author_id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  created_at: string | null;
  updated_at: string | null;
}
export interface CommentRow {
  id: number;
  article_id: number;
  author_id: number;
  body: string;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}
