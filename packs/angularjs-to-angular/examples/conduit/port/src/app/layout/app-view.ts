import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppFooter } from './footer';
import { AppHeader } from './header';

/**
 * The abstract `app` state's view (layout/app-view.html), drawn into the `<div ui-view>` of index.html. Its child states are
 * routes whose components use the selector `div[ui-view]` too, so the router creates the same `<div ui-view>` wrapper that
 * ui-router fills; it is inserted after the `<router-outlet>` element, which stays empty.
 */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './app-view.html',
  imports: [AppHeader, RouterOutlet, AppFooter],
})
export class AppView {}
