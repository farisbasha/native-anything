import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Article } from '../services/models';
import { ArticleMeta } from './article-meta';
import { FavoriteBtn } from './buttons';

/**
 * `<article-preview article="...">`. AngularJS 1.5 wraps transcluded top-level text in `<span class="ng-scope">`, so the count
 * inside the favourite button sits in that span.
 */
@Component({
  selector: 'article-preview',
  templateUrl: './article-preview.html',
  imports: [RouterLink, ArticleMeta, FavoriteBtn],
})
export class ArticlePreview {
  readonly article = input.required<Article>();
}
