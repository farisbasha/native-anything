import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ArticleActions } from '../components/article-actions';
import { CommentCard } from '../components/comment';
import { ListErrors } from '../components/list-errors';
import { ShowAuthed } from '../components/show-authed.directive';
import { CommentsService } from '../services/api.service';
import { markdown, ngModelValue } from '../services/forms';
import { errorsOf } from '../services/http';
import type { Article, Comment, Errors } from '../services/models';
import { UserService } from '../services/user.service';

/**
 * State `app.article` (`ArticleCtrl`). The article comes from the route's resolver, as ui-router's `resolve` injected it: the
 * page is not drawn before it is there. The comments are fetched after, as in the original.
 */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './article.html',
  imports: [FormsModule, RouterLink, ArticleActions, CommentCard, ListErrors, ShowAuthed],
})
export class ArticlePage {
  readonly resolved = input.required<Article>({ alias: 'article' });
  /** The page owns the article the two `<article-actions>` share (the original's one object behind both `=` bindings). */
  protected article = linkedSignal(() => this.resolved());
  private commentsService = inject(CommentsService);
  protected currentUser = inject(UserService).current();
  protected body = '';
  protected comments = signal<Comment[] | undefined>(undefined);
  protected commentForm = signal<{ isSubmitting: boolean; body: string; errors: Errors | unknown[] }>(this.emptyForm());

  ngOnInit() {
    this.body = markdown(this.article().body);
    this.commentsService.getAll(this.article().slug).then((comments) => this.comments.set(comments));
  }

  private emptyForm() {
    return { isSubmitting: false, body: '', errors: [] };
  }

  setBody(raw: string) {
    this.commentForm.update((f) => ({ ...f, body: raw }));
  }

  addComment() {
    this.commentForm.update((f) => ({ ...f, isSubmitting: true }));
    this.commentsService.add(this.article().slug, ngModelValue('text', this.commentForm().body) ?? '').then(
      (comment) => {
        this.comments.update((list) => [comment, ...(list ?? [])]);
        this.commentForm.set(this.emptyForm());
      },
      (err) => this.commentForm.update((f) => ({ ...f, isSubmitting: false, errors: errorsOf(err) })),
    );
  }

  deleteComment(commentId: number, index: number) {
    this.commentsService.destroy(commentId, this.article().slug).then(() => {
      this.comments.update((list) => (list ?? []).filter((_, i) => i !== index));
    });
  }
}
