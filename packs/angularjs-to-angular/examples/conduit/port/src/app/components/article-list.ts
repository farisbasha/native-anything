import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { ArticlesService } from '../services/api.service';
import type { Article, ListConfig } from '../services/models';
import { ArticlePreview } from './article-preview';
import { ListPagination } from './list-pagination';

/**
 * `<article-list limit="..." list-config="...">`. The parent's `$broadcast('setListTo', config)` becomes a new `listConfig`
 * input value (empty list, page 1); the pagination's `$emit('setPageTo', n)` becomes its output (the old list stays while the
 * page loads). Every field the template reads is a signal: a request callback that sets a plain field draws nothing.
 */
@Component({
  selector: 'article-list',
  templateUrl: './article-list.html',
  imports: [ArticlePreview, ListPagination],
})
export class ArticleList {
  readonly limit = input.required<number>();
  readonly listConfig = input.required<ListConfig>();
  private articles = inject(ArticlesService);

  protected list = signal<Article[]>([]);
  protected loading = signal(false);
  protected currentPage = signal<number | undefined>(undefined);
  protected totalPages = signal<number | undefined>(undefined);
  private config: ListConfig = {};
  private run = 0;

  constructor() {
    effect(() => {
      const next = this.listConfig();
      untracked(() => this.setListTo(next));
    });
  }

  setListTo(newList: ListConfig) {
    this.list.set([]);
    this.config = newList;
    this.totalPages.set(newList.totalPages);
    this.runQuery();
  }

  setPageTo(pageNumber: number) {
    this.config.currentPage = pageNumber;
    this.runQuery();
  }

  private runQuery() {
    this.loading.set(true);
    const limit = this.limit();
    const filters: Record<string, unknown> = { ...(this.config.filters ?? {}), limit };
    if (!this.config.currentPage) this.config.currentPage = 1;
    this.currentPage.set(this.config.currentPage);
    filters['offset'] = limit * (this.config.currentPage - 1);
    const run = ++this.run;
    this.articles.query({ type: this.config.type, filters }).then((res) => {
      if (run !== this.run) return;
      this.loading.set(false);
      this.list.set(res.articles);
      this.config.totalPages = Math.ceil(res.articlesCount / limit);
      this.totalPages.set(this.config.totalPages);
    });
  }

  /** A preview's favourite button changed its article: the list holds the new object. */
  replace(index: number, article: Article) {
    this.list.update((l) => l.map((a, i) => (i === index ? article : a)));
  }

  /** `ng-hide="totalPages <= 1"`: while the total is unknown, `undefined <= 1` is false and the empty pagination shows. */
  protected hidePagination(): boolean {
    const t = this.totalPages();
    return t !== undefined && t <= 1;
  }
}
