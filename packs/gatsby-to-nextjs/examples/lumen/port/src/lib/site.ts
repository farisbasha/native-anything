// The GraphQL data layer of the original, as reads of the file the content step wrote (scripts/build-content.mjs).
// Server only: read at build time by the pages, never shipped to the browser.
import fs from 'node:fs';
import path from 'node:path';
import type { Node } from '@/types/node';
import type { SiteMetadata } from '@/types/site-metadata';

export interface Route {
  path: string;
  template: 'index' | 'post' | 'page' | 'tag' | 'category' | 'tags' | 'categories' | 'not-found';
  context: {
    slug?: string;
    group?: string;
    limit?: number;
    offset?: number;
    pagination?: { currentPage: number; prevPagePath: string; nextPagePath: string; hasNextPage: boolean; hasPrevPage: boolean };
  };
}
export interface AvatarData {
  backgroundColor: string;
  width: number;
  height: number;
  images: { fallback: { src: string; srcSet: string; sizes: string }; sources: { srcSet: string; type: string; sizes: string }[] };
}
interface SiteFile {
  site: SiteMetadata['site']['siteMetadata'] & { feedLimit: number; googleAnalyticsId: string };
  nodes: (Node & { frontmatter: Node['frontmatter'] & { draft?: boolean } })[];
  posts: string[];
  tags: { fieldValue: string; totalCount: number }[];
  categories: { fieldValue: string; totalCount: number }[];
  routes: Route[];
  avatar: AvatarData | null;
  iconDigest: string;
}

let cached: SiteFile | undefined;
export function site(): SiteFile {
  cached ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), '.data/site.json'), 'utf8')) as SiteFile;
  return cached;
}

/** `allMarkdownRemark(filter: post, not draft [, group], sort: date DESC, limit, skip)` */
export function postsOf(ctx: Route['context'], by?: 'tags' | 'category') {
  const s = site();
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  let list = s.posts.map((id) => byId.get(id) as SiteFile['nodes'][number]);
  if (by === 'tags') list = list.filter((n) => n.frontmatter.tags?.includes(ctx.group ?? ''));
  if (by === 'category') list = list.filter((n) => n.frontmatter.category === ctx.group);
  return list.slice(ctx.offset ?? 0, (ctx.offset ?? 0) + (ctx.limit ?? list.length)).map((node) => ({ node }));
}

/** `markdownRemark(fields: { slug: { eq: $slug } })` */
export const nodeBySlug = (slug: string) => site().nodes.find((n) => n.fields.slug === slug);

export const routeOf = (p: string) => site().routes.find((r) => r.path === p);
