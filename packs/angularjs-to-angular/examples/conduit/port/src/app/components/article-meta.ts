import { DatePipe } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Article } from '../services/models';

/** `<article-meta article="...">` with `transclude: true`: the `<ng-transclude>` element stays around the projected content. */
@Component({
  selector: 'article-meta',
  templateUrl: './article-meta.html',
  imports: [RouterLink, DatePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ArticleMeta {
  readonly article = input.required<Article>();
}
