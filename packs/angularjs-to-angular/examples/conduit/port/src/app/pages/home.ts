import { LowerCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ArticleList } from '../components/article-list';
import { ShowAuthed } from '../components/show-authed.directive';
import { AppConstants } from '../constants';
import { TagsService } from '../services/api.service';
import type { ListConfig } from '../services/models';
import { UserService } from '../services/user.service';

/**
 * State `app.home` (`HomeCtrl`). `changeList` was `$scope.$broadcast('setListTo', ...)` down to the list; here the new config
 * is a signal the list reads as an input.
 */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './home.html',
  imports: [ArticleList, ShowAuthed, LowerCasePipe],
})
export class HomePage {
  protected appName = AppConstants.appName;
  protected tags = signal<string[] | undefined>(undefined);
  protected tagsLoaded = signal(false);
  protected listConfig = signal<ListConfig>({ type: inject(UserService).current() ? 'feed' : 'all' });

  constructor() {
    inject(TagsService)
      .getAll()
      .then((tags) => {
        this.tagsLoaded.set(true);
        this.tags.set(tags);
      });
  }

  changeList(event: Event, newList: ListConfig) {
    event.preventDefault();
    this.listConfig.set(newList);
  }
}
