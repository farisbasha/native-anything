import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ListErrors } from '../components/list-errors';
import { ArticlesService } from '../services/api.service';
import { errorsOf } from '../services/http';
import { ngModelValue } from '../services/forms';
import type { Article, Errors } from '../services/models';

type Draft = { slug?: string; title: string; description: string; body: string; tagList: string[] };

/** State `app.editor` (`EditorCtrl`): `article` is the route's resolved value, `null` for a new article. */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './editor.html',
  imports: [FormsModule, ListErrors],
})
export class EditorPage {
  readonly resolved = input<Article | null>(null, { alias: 'article' });
  private articles = inject(ArticlesService);
  private router = inject(Router);
  protected isSubmitting = signal(false);
  protected errors = signal<Errors | undefined>(undefined);
  protected article = signal<Draft>({ title: '', description: '', body: '', tagList: [] });
  protected view = { title: '', description: '', body: '' };
  protected tagField = '';

  ngOnInit() {
    const a = this.resolved();
    if (a) {
      this.article.set({ slug: a.slug, title: a.title, description: a.description, body: a.body, tagList: [...a.tagList] });
      this.view = { title: a.title, description: a.description, body: a.body };
    }
  }

  set(key: 'title' | 'description' | 'body', raw: string) {
    this.view[key] = raw;
    this.article.update((a) => ({ ...a, [key]: ngModelValue('text', raw) ?? '' }));
  }

  /** `ng-keyup="$event.keyCode == 13 && $ctrl.addTag()"`. */
  addTag() {
    const tag = ngModelValue('text', this.tagField) ?? '';
    if (!this.article().tagList.includes(tag)) {
      this.article.update((a) => ({ ...a, tagList: [...a.tagList, tag] }));
      this.tagField = '';
    }
  }

  removeTag(tagName: string) {
    this.article.update((a) => ({ ...a, tagList: a.tagList.filter((slug) => slug !== tagName) }));
  }

  submit() {
    this.isSubmitting.set(true);
    this.articles.save({ ...this.article() }).then(
      (newArticle) => this.router.navigate(['/article', newArticle.slug]),
      (err) => {
        this.isSubmitting.set(false);
        this.errors.set(errorsOf(err));
      },
    );
  }
}
