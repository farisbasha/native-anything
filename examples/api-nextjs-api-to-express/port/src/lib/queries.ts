import { userMapper } from './mapper.js';
import { prisma } from './prisma.js';

// The data functions of src/actions/*.ts. In Next.js these ran inside server components; here the same Prisma
// calls sit behind endpoints (routes/data.ts) and are reused by the write routes that answer with an article.
export const ARTICLE_PAGE_LIMIT = 10;

const articleInclude = (userId: string | undefined) => ({
  author: { include: { followedBy: { where: { followerId: userId } } } },
  favoritedBy: { where: { userId } },
  _count: { select: { favoritedBy: true } },
  tagList: { select: { tag: { select: { name: true } } } },
});

type ArticleRow = NonNullable<Awaited<ReturnType<typeof findArticle>>>;
const findArticle = (slug: string, userId: string | undefined) =>
  prisma.article.findUnique({ where: { slug }, include: articleInclude(userId) });

function shape(a: ArticleRow, userId: string | undefined) {
  return {
    ...a,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    author: { ...userMapper(a.author), following: a.author.followedBy.some((f) => f.followerId === userId) },
    tagList: a.tagList.map((t) => t.tag.name),
    favorited: a.favoritedBy.some((f) => f.userId === userId),
    favoritesCount: a._count.favoritedBy,
  };
}

export async function getArticle(slug: string, userId: string | undefined) {
  const data = await findArticle(slug, userId);
  return data ? shape(data, userId) : null;
}

export interface ArticlesParams {
  pageSize?: number;
  page?: number;
  tag?: string;
  feed?: string;
  author?: string;
  favorited?: string;
}

export async function getArticles(params: ArticlesParams, userId: string | undefined) {
  const { pageSize = ARTICLE_PAGE_LIMIT, page = 1 } = params;
  const offset = (page - 1) * ARTICLE_PAGE_LIMIT; // sic: the original offsets by the constant, not by pageSize
  // biome-ignore lint/suspicious/noExplicitAny: same loose query object as the original
  let query: any = {};
  if (params.tag) query = { tagList: { some: { tag: { name: params.tag } } } };
  if (params.feed === 'feed') query = { author: { followedBy: { some: { followerId: userId } } } };
  if (params.author) query = { author: { username: params.author } };
  if (params.favorited) query = { favoritedBy: { some: { favoritedBy: { username: params.favorited } } } };

  const articlesCount = await prisma.article.count({ where: query });
  const data = await prisma.article.findMany({
    where: query,
    skip: offset,
    take: pageSize,
    include: articleInclude(userId),
    orderBy: { createdAt: 'desc' },
  });
  return { articles: data.map((a) => shape(a, userId)), articlesCount };
}

export async function getComments(slug: string) {
  const comments = await prisma.comment.findMany({
    where: { article: { slug }, del: false },
    include: { author: true },
  });
  return comments.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    author: userMapper(c.author),
  }));
}

export async function getUserProfile(username: string, currentUserId: string | undefined) {
  try {
    const profile = await prisma.user.findUnique({
      where: { username },
      include: { followedBy: { where: { followerId: currentUserId } } },
    });
    if (!profile) return null;
    return userMapper(
      profile,
      profile.followedBy.some((f) => f.followerId === currentUserId),
    );
  } catch {
    return null;
  }
}

export async function getPopularTags() {
  return prisma.tag.findMany({
    where: { articles: { some: { NOT: [] } } },
    select: { id: true, name: true },
  });
}
