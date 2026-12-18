import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppConstants } from '../constants';
import { sortedParams } from './http';
import type { Article, Comment, Profile } from './models';

const api = AppConstants.api;

/** `Articles` service. */
@Injectable({ providedIn: 'root' })
export class ArticlesService {
  private http = inject(HttpClient);

  query(config: { type?: string; filters?: Record<string, unknown> }) {
    const url = `${api}/articles${config.type === 'feed' ? '/feed' : ''}`;
    return firstValueFrom(
      this.http.get<{ articles: Article[]; articlesCount: number }>(url, { params: sortedParams(config.filters) }),
    );
  }

  async get(slug: string): Promise<Article> {
    if (!slug.replace(' ', '')) throw new Error('Article slug is empty');
    const res = await firstValueFrom(this.http.get<{ article: Article }>(`${api}/articles/${slug}`));
    return res.article;
  }

  destroy(slug: string) {
    return firstValueFrom(this.http.delete(`${api}/articles/${slug}`));
  }

  async save(article: Partial<Article>): Promise<Article> {
    const { slug, ...rest } = article;
    const res = slug
      ? await firstValueFrom(this.http.put<{ article: Article }>(`${api}/articles/${slug}`, { article: rest }))
      : await firstValueFrom(this.http.post<{ article: Article }>(`${api}/articles`, { article: rest }));
    return res.article;
  }

  favorite(slug: string) {
    return firstValueFrom(this.http.post(`${api}/articles/${slug}/favorite`, null));
  }

  unfavorite(slug: string) {
    return firstValueFrom(this.http.delete(`${api}/articles/${slug}/favorite`));
  }
}

/** `Comments` service. */
@Injectable({ providedIn: 'root' })
export class CommentsService {
  private http = inject(HttpClient);

  async add(slug: string, body: string): Promise<Comment> {
    const res = await firstValueFrom(
      this.http.post<{ comment: Comment }>(`${api}/articles/${slug}/comments`, { comment: { body } }),
    );
    return res.comment;
  }

  async getAll(slug: string): Promise<Comment[]> {
    const res = await firstValueFrom(this.http.get<{ comments: Comment[] }>(`${api}/articles/${slug}/comments`));
    return res.comments;
  }

  destroy(commentId: number, slug: string) {
    return firstValueFrom(this.http.delete(`${api}/articles/${slug}/comments/${commentId}`));
  }
}

/** `Profile` service. */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private http = inject(HttpClient);

  async get(username: string): Promise<Profile> {
    const res = await firstValueFrom(this.http.get<{ profile: Profile }>(`${api}/profiles/${username}`));
    return res.profile;
  }

  follow(username: string) {
    return firstValueFrom(this.http.post(`${api}/profiles/${username}/follow`, null));
  }

  unfollow(username: string) {
    return firstValueFrom(this.http.delete(`${api}/profiles/${username}/follow`));
  }
}

/** `Tags` service. */
@Injectable({ providedIn: 'root' })
export class TagsService {
  private http = inject(HttpClient);

  async getAll(): Promise<string[]> {
    const res = await firstValueFrom(this.http.get<{ tags: string[] }>(`${api}/tags`));
    return res.tags;
  }
}
