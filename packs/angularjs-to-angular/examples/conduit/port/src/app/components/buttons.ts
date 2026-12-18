import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArticlesService, ProfileService } from '../services/api.service';
import type { Article, Profile } from '../services/models';
import { UserService } from '../services/user.service';

/**
 * `<favorite-btn article="...">content</favorite-btn>`. The original's `=` binding shares the article object: the button
 * mutates it and every view of it is redrawn by the next digest. The object is still shared here; after the request the button
 * calls `markForCheck`, which redraws every view that reads it (zoneless change detection has no digest to do it).
 * Signed out, it sends the visitor to the sign-up page and stays "submitting", as the original does.
 */
@Component({
  selector: 'favorite-btn',
  templateUrl: './favorite-btn.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class FavoriteBtn {
  readonly article = input.required<Article>();
  protected isSubmitting = signal(false);
  private user = inject(UserService);
  private articles = inject(ArticlesService);
  private router = inject(Router);
  private cd = inject(ChangeDetectorRef);

  async submit() {
    this.isSubmitting.set(true);
    if (!this.user.current()) {
      this.router.navigateByUrl('/register');
      return;
    }
    const a = this.article();
    if (a.favorited) {
      await this.articles.unfavorite(a.slug);
      a.favorited = false;
      a.favoritesCount--;
    } else {
      await this.articles.favorite(a.slug);
      a.favorited = true;
      a.favoritesCount++;
    }
    this.isSubmitting.set(false);
    this.cd.markForCheck();
  }
}

/** `<follow-btn user="...">`, the same pattern as the favourite button. */
@Component({
  selector: 'follow-btn',
  templateUrl: './follow-btn.html',
})
export class FollowBtn {
  readonly user = input.required<Profile>();
  protected isSubmitting = signal(false);
  private current = inject(UserService);
  private profiles = inject(ProfileService);
  private router = inject(Router);
  private cd = inject(ChangeDetectorRef);

  async submit() {
    this.isSubmitting.set(true);
    if (!this.current.current()) {
      this.router.navigateByUrl('/register');
      return;
    }
    const u = this.user();
    if (u.following) {
      await this.profiles.unfollow(u.username);
      u.following = false;
    } else {
      await this.profiles.follow(u.username);
      u.following = true;
    }
    this.isSubmitting.set(false);
    this.cd.markForCheck();
  }
}
