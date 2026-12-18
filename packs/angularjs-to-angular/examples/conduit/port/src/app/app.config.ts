import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  type RouterStateSnapshot,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withHashLocation,
  withRouterConfig,
} from '@angular/router';
import { AppConstants } from './constants';
import { authInterceptor } from './services/http';
import { routes } from './routes';

/**
 * `$rootScope.setPageTitle`: "<title> — Conduit" from the state's `title` on `$stateChangeSuccess`; the article and profile
 * controllers then set their own from the resolved data, which is read here from the same snapshot.
 */
@Injectable()
class PageTitle extends TitleStrategy {
  private title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    let leaf = snapshot.root;
    while (leaf.firstChild) leaf = leaf.firstChild;
    let t = this.buildTitle(snapshot);
    const { article, profile, profileState } = leaf.data;
    if (article?.title) t = article.title;
    else if (profile && profileState === 'main') t = `@${profile.username}`;
    else if (profile && profileState === 'favorites') t = `Articles favorited by ${profile.username}`;
    this.title.setTitle(t ? `${t} — ${AppConstants.appName}` : AppConstants.appName);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(
      routes,
      withHashLocation(),
      withComponentInputBinding(),
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
    ),
    { provide: TitleStrategy, useClass: PageTitle },
  ],
};
