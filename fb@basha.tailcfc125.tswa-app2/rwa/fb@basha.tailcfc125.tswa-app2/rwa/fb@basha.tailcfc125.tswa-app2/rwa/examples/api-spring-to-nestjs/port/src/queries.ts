import { Injectable } from '@nestjs/common';
import { Db, type Row, inList } from './db';
import type { User } from './security';

export interface ProfileData {
  id: string;
  username: string | null;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface ArticleData {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  favorited: boolean;
  favoritesCount: number;
  createdAt: number;
  updatedAt: number;
  tagList: string[];
  profile: ProfileData;
}

export interface CommentData {
  id: string;
  body: string;
  createdAt: number;
  profile: ProfileData;
}

const iso = (ms: number): string => new Date(ms).toISOString();

export const profileJson = (p: ProfileData) => ({
  username: p.username,
  bio: p.bio,
  image: p.image,
  following: p.following,
});

/** ArticleData as Jackson writes it: every getter, including `getCursor()` (a DateTimeCursor holding updatedAt). */
export const articleJson = (a: ArticleData) => ({
  id: a.id,
  slug: a.slug,
  title: a.title,
  description: a.description,
  body: a.body,
  favorited: a.favorited,
  favoritesCount: a.favoritesCount,
  createdAt: iso(a.createdAt),
  updatedAt: iso(a.updatedAt),
  tagList: a.tagList,
  author: profileJson(a.profile),
  cursor: { data: iso(a.updatedAt) },
});

export const commentJson = (c: CommentData) => ({
  id: c.id,
  body: c.body,
  createdAt: iso(c.createdAt),
  updatedAt: iso(c.createdAt),
  author: profileJson(c.profile),
  cursor: { data: iso(c.createdAt) },
});

export interface Page {
  offset: number;
  limit: number;
}

/** `new Page(offset, limit)`: offset below 1 stays 0, limit below 1 stays 20, limit above 100 becomes 100. */
export function pageOf(offset: number, limit: number): Page {
  return { offset: offset > 0 ? offset : 0, limit: limit > 100 ? 100 : limit > 0 ? limit : 20 };
}

const SELECT_ARTICLE_DATA = `select
  A.id articleId, A.slug articleSlug, A.title articleTitle, A.description articleDescription, A.body articleBody,
  A.created_at articleCreatedAt, A.updated_at articleUpdatedAt, T.name tagName,
  U.id userId, U.username userUsername, U.bio userBio, U.image userImage
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join users U on U.id = A.user_id`;

const SELECT_ARTICLE_IDS = `select DISTINCT(A.id) articleId, A.created_at
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join article_favorites AF on AF.article_id = A.id
  left join users AU on AU.id = A.user_id
  left join users AFU on AFU.id = AF.user_id`;

const profileOf = (r: Row): ProfileData => ({
  id: r.userId as string,
  username: r.userUsername as string | null,
  bio: r.userBio as string | null,
  image: r.userImage as string | null,
  following: false,
});

/** MyBatis nested result mapping: rows with the same article id merge, tags collect in row order. */
function groupArticles(rows: Row[]): ArticleData[] {
  const byId = new Map<string, ArticleData>();
  for (const r of rows) {
    let a = byId.get(r.articleId as string);
    if (!a) {
      a = {
        id: r.articleId as string,
        slug: r.articleSlug as string,
        title: r.articleTitle as string,
        description: r.articleDescription as string,
        body: r.articleBody as string,
        favorited: false,
        favoritesCount: 0,
        createdAt: Number(r.articleCreatedAt),
        updatedAt: Number(r.articleUpdatedAt),
        tagList: [],
        profile: profileOf(r),
      };
      byId.set(a.id, a);
    }
    if (r.tagName !== null && r.tagName !== undefined && !a.tagList.includes(r.tagName as string))
      a.tagList.push(r.tagName as string);
  }
  return [...byId.values()];
}

@Injectable()
export class QueryService {
  constructor(private readonly db: Db) {}

  // ---- users and profiles

  findProfile(username: string, current: User | undefined): ProfileData | undefined {
    const u = this.db.get('select * from users where username = ?', username);
    if (!u) return undefined;
    return {
      id: u.id as string,
      username: u.username as string | null,
      bio: u.bio as string | null,
      image: u.image as string | null,
      following: current ? this.isFollowing(current.id, u.id as string) : false,
    };
  }

  findUserData(id: string): { email: string; username: string; bio: string | null; image: string | null } | undefined {
    const u = this.db.get('select * from users where id = ?', id);
    return u as { email: string; username: string; bio: string | null; image: string | null } | undefined;
  }

  isFollowing(userId: string, anotherUserId: string): boolean {
    const r = this.db.get('select count(1) c from follows where user_id = ? and follow_id = ?', userId, anotherUserId);
    return Number(r?.c) !== 0;
  }

  private followingAuthors(userId: string, ids: string[]): Set<string> {
    const l = inList(ids);
    return new Set(
      this.db
        .all(`select F.follow_id f from follows F where F.follow_id in ${l.sql} and F.user_id = ?`, ...l.params, userId)
        .map((r) => r.f as string),
    );
  }

  private followedUsers(userId: string): string[] {
    return this.db.all('select F.follow_id f from follows F where F.user_id = ?', userId).map((r) => r.f as string);
  }

  // ---- articles

  findArticleById(id: string, user: User | undefined): ArticleData | undefined {
    const a = groupArticles(this.db.all(`${SELECT_ARTICLE_DATA} where A.id = ?`, id))[0];
    return a ? this.fillOne(a, user) : undefined;
  }

  findArticleBySlug(slug: string, user: User | undefined): ArticleData | undefined {
    const a = groupArticles(this.db.all(`${SELECT_ARTICLE_DATA} where A.slug = ?`, slug))[0];
    return a ? this.fillOne(a, user) : undefined;
  }

  private fillOne(a: ArticleData, user: User | undefined): ArticleData {
    if (user) {
      const fav = this.db.get('select count(1) c from article_favorites where user_id = ? and article_id = ?', user.id, a.id);
      a.favorited = Number(fav?.c) !== 0;
      const cnt = this.db.get('select count(1) c from article_favorites where article_id = ?', a.id);
      a.favoritesCount = Number(cnt?.c);
      a.profile.following = this.isFollowing(user.id, a.profile.id);
    }
    return a;
  }

  findRecentArticles(
    tag: string | undefined,
    author: string | undefined,
    favoritedBy: string | undefined,
    page: Page,
    current: User | undefined,
  ): { articles: ArticleData[]; count: number } {
    const where: string[] = [];
    const params: string[] = [];
    if (tag !== undefined) {
      where.push('T.name = ?');
      params.push(tag);
    }
    if (author !== undefined) {
      where.push('AND AU.username = ?');
      params.push(author);
    }
    if (favoritedBy !== undefined) {
      where.push('AND AFU.username = ?');
      params.push(favoritedBy);
    }
    // MyBatis <where> strips a leading AND
    const clause = where.length ? ` where ${where.join(' ').replace(/^AND /, '')}` : '';
    const ids = this.db
      .all(`${SELECT_ARTICLE_IDS}${clause} order by A.created_at desc limit ?, ?`, ...params, page.offset, page.limit)
      .map((r) => r.articleId as string);
    const countSql = `select count(DISTINCT A.id) c from articles A
      left join article_tags AT on A.id = AT.article_id
      left join tags T on T.id = AT.tag_id
      left join article_favorites AF on AF.article_id = A.id
      left join users AU on AU.id = A.user_id
      left join users AFU on AFU.id = AF.user_id${clause}`;
    const count = Number(this.db.get(countSql, ...params)?.c);
    if (ids.length === 0) return { articles: [], count };
    const l = inList(ids);
    const articles = groupArticles(
      this.db.all(`${SELECT_ARTICLE_DATA} where A.id in ${l.sql} order by A.created_at desc`, ...l.params),
    );
    this.fillMany(articles, current);
    return { articles, count };
  }

  findUserFeed(user: User, page: Page): { articles: ArticleData[]; count: number } {
    const followed = this.followedUsers(user.id);
    if (followed.length === 0) return { articles: [], count: 0 };
    const l = inList(followed);
    const articles = groupArticles(
      this.db.all(`${SELECT_ARTICLE_DATA} where A.user_id in ${l.sql} limit ?, ?`, ...l.params, page.offset, page.limit),
    );
    this.fillMany(articles, user);
    const count = Number(this.db.get(`select count(1) c from articles A where A.user_id in ${l.sql}`, ...l.params)?.c);
    return { articles, count };
  }

  /** fillExtraInfo(list): the favourites count query is built with an `in` list, which breaks on an empty list. */
  private fillMany(articles: ArticleData[], current: User | undefined): void {
    const ids = articles.map((a) => a.id);
    const l = inList(ids);
    const counts = new Map(
      this.db
        .all(
          `select A.id id, count(AF.user_id) as favoriteCount from articles A
           left join article_favorites AF on A.id = AF.article_id where id in ${l.sql} group by A.id`,
          ...l.params,
        )
        .map((r) => [r.id as string, Number(r.favoriteCount)]),
    );
    for (const a of articles) a.favoritesCount = counts.get(a.id) ?? 0;
    if (!current) return;
    const fav = new Set(
      this.db
        .all(
          `select A.id id from articles A left join article_favorites AF on A.id = AF.article_id
           where id in ${l.sql} and AF.user_id = ?`,
          ...l.params,
          current.id,
        )
        .map((r) => r.id as string),
    );
    const following = this.followingAuthors(current.id, articles.map((a) => a.profile.id));
    for (const a of articles) {
      if (fav.has(a.id)) a.favorited = true;
      if (following.has(a.profile.id)) a.profile.following = true;
    }
  }

  allTags(): string[] {
    return this.db.all('select name from tags').map((r) => r.name as string);
  }

  // ---- comments

  private static readonly SELECT_COMMENT = `SELECT C.id commentId, C.body commentBody, C.created_at commentCreatedAt,
    C.article_id commentArticleId, U.id userId, U.username userUsername, U.bio userBio, U.image userImage
    from comments C left join users U on C.user_id = U.id`;

  private static commentOf(r: Row): CommentData {
    return {
      id: r.commentId as string,
      body: r.commentBody as string,
      createdAt: Number(r.commentCreatedAt),
      profile: profileOf(r),
    };
  }

  findCommentById(id: string, user: User): CommentData | undefined {
    const r = this.db.get(`${QueryService.SELECT_COMMENT} where C.id = ?`, id);
    if (!r) return undefined;
    const c = QueryService.commentOf(r);
    c.profile.following = this.isFollowing(user.id, c.profile.id);
    return c;
  }

  findCommentsByArticleId(articleId: string, user: User | undefined): CommentData[] {
    const comments = this.db
      .all(`${QueryService.SELECT_COMMENT} where C.article_id = ?`, articleId)
      .map(QueryService.commentOf);
    if (comments.length > 0 && user) {
      const following = this.followingAuthors(user.id, comments.map((c) => c.profile.id));
      for (const c of comments) if (following.has(c.profile.id)) c.profile.following = true;
    }
    return comments;
  }
}
