// The site's content, read from the export WordPress wrote once (snippets/wp-export.php): content/content.json and
// content/uploads/. Nothing here talks to WordPress. Read at build time and by the server for search and feeds.
import fs from 'node:fs';
import path from 'node:path';

export interface Term {
  id: number;
  taxonomy: 'category' | 'post_tag' | 'post_format';
  slug: string;
  name: string;
  description: string;
  parent: number;
  count: number;
  path: string;
}
export interface Author {
  id: number;
  login: string;
  nicename: string;
  displayName: string;
  description: string;
  url: string;
  path: string;
  posts: number;
}
export interface Post {
  id: number;
  type: 'post' | 'page';
  status: string;
  slug: string;
  path: string | null;
  title: string;
  titleRaw: string;
  titleFeed: string;
  date: string;
  dateGmt: string;
  modified: string;
  modifiedGmt: string;
  author: number;
  parent: number;
  menuOrder: number;
  template: string;
  sticky: boolean;
  format: string;
  protected: boolean;
  commentStatus: string;
  commentCount: number;
  categories: number[];
  tags: number[];
  featured: number | null;
  guid: string;
  pages: string[];
  teaser: string;
  excerpt: string;
  /** The feed texts; contentAfterBlocks: a classic post's content once a post with blocks went through the_content in the
   * same request (only where it differs). */
  feed: { content: string; description: string; categories: string; contentAfterBlocks?: string } | null;
  blocks?: Record<string, string>;
  blockCss?: string;
  /** What WordPress's search reads: the stored title, excerpt and content. */
  search?: { title: string; excerpt: string; content: string; password: boolean };
}
export interface Attachment {
  id: number;
  parent: number;
  slug: string;
  title: string;
  caption: string;
  alt: string;
  mime: string;
  url: string;
  path: string;
  date: string;
  meta: {
    width?: number;
    height?: number;
    file?: string;
    sizes?: Record<string, { file: string; width: number; height: number; 'mime-type': string }>;
  } | null;
}
export interface Comment {
  id: number;
  post: number;
  parent: number;
  author: string;
  authorUrl: string;
  userId: number;
  date: string;
  dateGmt: string;
  type: string;
  content: string;
  contentRss: string;
}
export interface MenuItem {
  id: number;
  parent: number;
  order: number;
  title: string;
  url: string;
  attrTitle: string;
  target: string;
  classes: string[];
  xfn: string;
  description: string;
  type: string;
  object: string;
  objectId: number;
}
export interface Export {
  schema: string;
  site: {
    name: string;
    description: string;
    origin: string;
    language: string;
    charset: string;
    version: string;
    options: Record<string, unknown>;
  };
  authors: Author[];
  terms: Term[];
  posts: Post[];
  attachments: Attachment[];
  comments: Comment[];
  menus: { locations: Record<string, number>; menus: { id: number; name: string; slug: string; items: MenuItem[] }[] };
  widgets: Record<string, unknown[]>;
}

/** The address the site answers at: the original's, as a real move keeps the domain (SITE_URL, default the proof's origin). */
export const ORIGIN = (process.env.SITE_URL ?? 'http://127.0.0.1:18110').replace(/\/$/, '');

const CONTENT_DIR = process.env.RWA_CONTENT_DIR ?? path.join(process.cwd(), 'content');

let cached: Export | undefined;
/** The export, with the `{{origin}}` placeholder the export wrote replaced by this site's address. */
export function site(): Export {
  if (cached) return cached;
  const raw = fs.readFileSync(path.join(CONTENT_DIR, 'content.json'), 'utf8');
  cached = JSON.parse(raw.replaceAll('{{origin}}', ORIGIN)) as Export;
  return cached;
}

export const url = (p: string) => ORIGIN + p;
