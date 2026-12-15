import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Db, type Param } from './db';
import { HttpFail } from './http';
import { isEmail, isEmpty, javaHashSetOrder, looksLikeBcrypt, toSlug } from './java';
import { type User, findUser } from './security';

const DEFAULT_IMAGE = 'https://static.productionready.io/images/smiley-cyrus.jpg';

export interface ArticleRow {
  id: string;
  userId: string;
  slug: string;
  title: string;
  description: string;
  body: string;
}

@Injectable()
export class Commands {
  constructor(private readonly db: Db) {}

  // ---- users

  findUser(column: 'id' | 'username' | 'email', value: string | null): User | undefined {
    return findUser(this.db, column, value);
  }

  createUser(email: string, username: string, password: string): User {
    const user: User = {
      id: randomUUID(),
      email,
      username,
      password: bcrypt.hashSync(password, 10),
      bio: '',
      image: DEFAULT_IMAGE,
    };
    this.db.run(
      'insert into users (id, username, email, password, bio, image) values(?, ?, ?, ?, ?, ?)',
      user.id,
      user.username,
      user.email,
      user.password,
      user.bio,
      user.image,
    );
    return user;
  }

  passwordMatches(raw: string, stored: string | null): boolean {
    if (!looksLikeBcrypt(stored)) return false;
    try {
      return bcrypt.compareSync(raw, stored as string);
    } catch {
      return false;
    }
  }

  /** User.update: empty values are ignored. The password is stored as sent (the original never encodes it here). */
  updateUser(user: User, email: string | null, username: string | null, password: string | null, bio: string | null, image: string | null): void {
    if (!isEmpty(email)) user.email = email as string;
    if (!isEmpty(username)) user.username = username as string;
    if (!isEmpty(password)) user.password = password;
    if (!isEmpty(bio)) user.bio = bio;
    if (!isEmpty(image)) user.image = image;
    // UserMapper.update: <set> keeps a column when its value is not the empty string
    const cols: [string, string | null][] = [
      ['username', user.username],
      ['email', user.email],
      ['password', user.password],
      ['bio', user.bio],
      ['image', user.image],
    ];
    const set = cols.filter(([, v]) => v !== '');
    if (set.length === 0) throw new Error('syntax error: empty <set>');
    this.db.run(
      `update users set ${set.map(([c]) => `${c} = ?`).join(', ')} where id = ?`,
      ...set.map(([, v]) => v as Param),
      user.id,
    );
  }

  emailValid = isEmail;

  saveRelation(userId: string, targetId: string): void {
    if (!this.findRelation(userId, targetId)) this.db.run('insert into follows(user_id, follow_id) values (?, ?)', userId, targetId);
  }

  findRelation(userId: string, targetId: string): boolean {
    return !!this.db.get('select F.user_id followUserId from follows F where F.user_id = ? and F.follow_id = ?', userId, targetId);
  }

  removeRelation(userId: string, targetId: string): void {
    this.db.run('delete from follows where user_id = ? and follow_id = ?', userId, targetId);
  }

  // ---- articles

  findArticleBySlug(slug: string): ArticleRow | undefined {
    const r = this.db.get('select id, user_id, slug, title, description, body from articles where slug = ?', slug);
    return r ? { id: r.id as string, userId: r.user_id as string, slug: r.slug as string, title: r.title as string, description: r.description as string, body: r.body as string } : undefined;
  }

  slugTaken(title: string): boolean {
    return !!this.db.get('select id from articles where slug = ?', toSlug(title));
  }

  createArticle(title: string, description: string, body: string, tagList: (string | null)[] | null | undefined, userId: string): string {
    // new HashSet<>(null) throws NullPointerException
    if (tagList === null || tagList === undefined) throw new Error('NullPointerException: tagList');
    const tags = javaHashSetOrder(tagList);
    const id = randomUUID();
    const now = Date.now();
    this.db.tx(() => {
      for (const name of tags) {
        const found = name === null ? undefined : this.db.get('select id, name from tags where name = ?', name);
        let tagId: string;
        if (found) tagId = found.id as string;
        else {
          tagId = randomUUID();
          this.db.run('insert into tags (id, name) values (?, ?)', tagId, name);
        }
        this.db.run('insert into article_tags (article_id, tag_id) values(?, ?)', id, tagId);
      }
      this.db.run(
        'insert into articles(id, slug, title, description, body, user_id, created_at, updated_at) values(?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        toSlug(title),
        title,
        description,
        body,
        userId,
        now,
        now,
      );
    });
    return id;
  }

  /** Article.update + ArticleMapper.update (which never writes updated_at). */
  updateArticle(a: ArticleRow, title: string | null, description: string | null, body: string | null): void {
    if (!isEmpty(title)) {
      a.title = title as string;
      a.slug = toSlug(title as string);
    }
    if (!isEmpty(description)) a.description = description as string;
    if (!isEmpty(body)) a.body = body as string;
    this.db.run('update articles set title = ?, slug = ?, description = ?, body = ? where id = ?', a.title, a.slug, a.description, a.body, a.id);
  }

  removeArticle(id: string): void {
    this.db.run('delete from articles where id = ?', id);
  }

  saveFavorite(articleId: string, userId: string): void {
    if (!this.db.get('select 1 from article_favorites where article_id = ? and user_id = ?', articleId, userId))
      this.db.run('insert into article_favorites (article_id, user_id) values (?, ?)', articleId, userId);
  }

  removeFavorite(articleId: string, userId: string): void {
    this.db.run('delete from article_favorites where article_id = ? and user_id = ?', articleId, userId);
  }

  // ---- comments

  createComment(body: string, userId: string, articleId: string): string {
    const id = randomUUID();
    const now = Date.now();
    this.db.run('insert into comments(id, body, user_id, article_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?)', id, body, userId, articleId, now, now);
    return id;
  }

  findComment(articleId: string, id: string): { id: string; userId: string } | undefined {
    const r = this.db.get('select id commentId, user_id commentUserId from comments where id = ? and article_id = ?', id, articleId);
    return r ? { id: r.commentId as string, userId: r.commentUserId as string } : undefined;
  }

  removeComment(id: string): void {
    this.db.run('delete from comments where id = ?', id);
  }
}

export const forbidden = (): HttpFail => new HttpFail(403, { __bootError: true });
export const notFound = (): HttpFail => new HttpFail(404, { __bootError: true });
