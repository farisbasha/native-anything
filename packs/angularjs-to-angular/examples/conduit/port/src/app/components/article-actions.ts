import { Component, inject, model, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ArticlesService } from '../services/api.service';
import type { Article } from '../services/models';
import { UserService } from '../services/user.service';
import { ArticleMeta } from './article-meta';
import { FavoriteBtn, FollowBtn } from './buttons';

/**
 * `<article-actions article="...">`. The original's constructor read the binding (AngularJS 1.5 assigns bindings before the
 * constructor runs); an Angular input is not set yet in the constructor, so `canModify` is computed in `ngOnInit`, once, as the
 * original computed it once. `article` is a `model()`, so the favourite and follow buttons' changes reach the page and its other
 * `<article-actions>`.
 */
@Component({
  selector: 'article-actions',
  templateUrl: './article-actions.html',
  imports: [RouterLink, ArticleMeta, FavoriteBtn, FollowBtn],
})
export class ArticleActions {
  readonly article = model.required<Article>();
  private articles = inject(ArticlesService);
  private router = inject(Router);
  private user = inject(UserService);
  protected canModify = false;
  protected isDeleting = signal(false);

  ngOnInit() {
    const u = this.user.current();
    this.canModify = u ? u.username === this.article().author.username : false;
  }

  deleteArticle() {
    this.isDeleting.set(true);
    this.articles.destroy(this.article().slug).then(
      () => this.router.navigateByUrl('/'),
      () => this.router.navigateByUrl('/'),
    );
  }
}
