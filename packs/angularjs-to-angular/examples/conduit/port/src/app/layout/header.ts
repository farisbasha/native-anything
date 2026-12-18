import { LowerCasePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ShowAuthed } from '../components/show-authed.directive';
import { AppConstants } from '../constants';
import { UserService } from '../services/user.service';

/**
 * `<app-header>`. The controller's `$scope.$watch('User.current')` copied the user into `currentUser`; the template reads the
 * signal instead. `ui-sref-active` is active for its own state only, so every `routerLinkActive` matches exactly: without it the
 * Home link (`/`) would be active on every page.
 */
@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  imports: [RouterLink, RouterLinkActive, LowerCasePipe, ShowAuthed],
})
export class AppHeader {
  protected appName = AppConstants.appName;
  protected user = inject(UserService).current;
}
