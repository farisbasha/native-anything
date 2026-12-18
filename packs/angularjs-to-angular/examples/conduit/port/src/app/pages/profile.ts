import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FollowBtn } from '../components/buttons';
import type { ListConfig, Profile } from '../services/models';
import { UserService } from '../services/user.service';
import { ArticleList } from '../components/article-list';

/** Abstract state `app.profile` (`ProfileCtrl`): the profile from the route's resolver, its child states in the outlet. */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './profile.html',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, FollowBtn],
})
export class ProfilePage {
  readonly resolved = input.required<Profile>({ alias: 'profile' });
  /** The follow button's new object lands here (`=` binding in the original). */
  protected profile = linkedSignal(() => this.resolved());
  private user = inject(UserService);
  protected isUser = false;

  ngOnInit() {
    const u = this.user.current();
    this.isUser = u ? u.username === this.profile().username : false;
  }
}

/** States `app.profile.main` and `app.profile.favorites` (`ProfileArticlesCtrl`): the author's or the favourited articles. */
@Component({
  selector: 'div[ui-view]',
  template: '<article-list [limit]="5" [listConfig]="listConfig()"></article-list>\n',
  imports: [ArticleList],
})
export class ProfileArticlesPage {
  readonly profile = input.required<Profile>();
  readonly profileState = input.required<'main' | 'favorites'>();
  protected listConfig = computed<ListConfig>(() =>
    this.profileState() === 'main'
      ? { type: 'all', filters: { author: this.profile().username } }
      : { type: 'all', filters: { favorited: this.profile().username } },
  );
}
