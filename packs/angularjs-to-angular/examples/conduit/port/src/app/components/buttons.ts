import { CUSTOM_ELEMENTS_SCHEMA, Component, inject, model, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArticlesService, ProfileService } from '../services/api.service';
import type { Article, Profile } from '../services/models';
import { UserService } from '../services/user.service';

/**
 * `<favorite-btn article="...">content</favorite-btn>`. The original's `=` binding shares the article object: the button
 * mutates it and the next digest redraws every view of it. Components are OnPush by default in Angular 22, so a mutated object
 * redraws nothing: the article is a `model()`, the button sets a new object and every two-way binding up to its owner follows.
 * Signed out, it sends the visitor to the sign-up page and stays "submitting", as the original does.
 */
@Component({
  selector: 'favorite-btn',
  templateUrl: './favorite-btn.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class FavoriteBtn {
  readonly article = model.required<Article>();
  protected isSubmitting = signal(false);
  private user = inject(UserService);
  private articles = inject(ArticlesService);
  private router = inject(Router);

  async submit() {
    this.isSubmitting.set(true);
    if (!this.user.current()) {
      this.router.navigateByUrl('/register');
      return;
    }
    const a = this.article();
    if (a.favorited) {
      await this.articles.unfavorite(a.slug);
      this.isSubmitting.set(false);
      this.article.set({ ...a, favorited: false, favoritesCount: a.favoritesCount - 1 });
    } else {
      await this.articles.favorite(a.slug);
      this.isSubmitting.set(false);
      this.article.set({ ...a, favorited: true, favoritesCount: a.favoritesCount + 1 });
    }
  }
}

/** `<follow-btn user="...">`, the same pattern as the favourite button: `user` is a `model()`. */
@Component({
  selector: 'follow-btn',
  templateUrl: './follow-btn.html',
})
export class FollowBtn {
  readonly user = model.required<Profile>();
  protected isSubmitting = signal(false);
  private current = inject(UserService);
  private profiles = inject(ProfileService);
  private router = inject(Router);

  async submit() {
    this.isSubmitting.set(true);
    if (!this.current.current()) {
      this.router.navigateByUrl('/register');
      return;
    }
    const u = this.user();
    if (u.following) {
      await this.profiles.unfollow(u.username);
      this.isSubmitting.set(false);
      this.user.set({ ...u, following: false });
    } else {
      await this.profiles.follow(u.username);
      this.isSubmitting.set(false);
      this.user.set({ ...u, following: true });
    }
  }
}
