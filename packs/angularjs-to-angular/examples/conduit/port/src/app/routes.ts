import { inject } from '@angular/core';
import {
  type CanActivateFn,
  RedirectCommand,
  type ResolveFn,
  Router,
  type Routes,
  UrlSegment,
  type UrlMatcher,
} from '@angular/router';
import { AuthPage } from './pages/auth';
import { ArticlePage } from './pages/article';
import { EditorPage } from './pages/editor';
import { HomePage } from './pages/home';
import { ProfileArticlesPage, ProfilePage } from './pages/profile';
import { SettingsPage } from './pages/settings';
import { ArticlesService, ProfileService } from './services/api.service';
import type { Article, Profile } from './services/models';
import { UserService } from './services/user.service';

/** The abstract `app` state's `resolve: { auth: User.verifyAuth() }`. */
const verifyAuth: ResolveFn<boolean> = () => inject(UserService).verifyAuth();

/** `resolve: { auth: User.ensureAuthIs(bool) }`, which sent the visitor home with `$state.go('app.home')`: a guard. */
const ensureAuthIs =
  (bool: boolean): CanActivateFn =>
  async () =>
    (await inject(UserService).verifyAuth()) === bool ? true : inject(Router).parseUrl('/');

/** A resolve that sends the visitor home when it fails (`(err) => $state.go('app.home')`). */
const home = () => new RedirectCommand(inject(Router).parseUrl('/'));

const articleResolver: ResolveFn<Article | RedirectCommand> = (route) => {
  const router = inject(Router);
  return inject(ArticlesService)
    .get(route.paramMap.get('slug') ?? '')
    .catch(() => new RedirectCommand(router.parseUrl('/')));
};

const editorArticle: ResolveFn<Article | null | RedirectCommand> = async (route) => {
  const slug = route.paramMap.get('slug');
  if (!slug) return null;
  const router = inject(Router);
  const user = inject(UserService);
  try {
    const article = await inject(ArticlesService).get(slug);
    return user.current()?.username === article.author.username ? article : new RedirectCommand(router.parseUrl('/'));
  } catch {
    return new RedirectCommand(router.parseUrl('/'));
  }
};

const profileResolver: ResolveFn<Profile | RedirectCommand> = (route) => {
  const redirect = home();
  return inject(ProfileService)
    .get(route.paramMap.get('username') ?? '')
    .catch(() => redirect);
};

/**
 * ui-router's `url: '/@:username'` puts the parameter inside a segment; a route `path` only matches whole segments, so a
 * matcher takes the first segment when it starts with `@`.
 */
const profileMatcher: UrlMatcher = (segments) => {
  const first = segments[0];
  if (!first || !first.path.startsWith('@') || first.path.length < 2) return null;
  return { consumed: [first], posParams: { username: new UrlSegment(first.path.slice(1), {}) } };
};

export const routes: Routes = [
  {
    path: '',
    resolve: { auth: verifyAuth },
    children: [
      { path: '', pathMatch: 'full', component: HomePage, title: 'Home' },
      { path: 'login', component: AuthPage, title: 'Sign in', data: { authType: 'login' }, canActivate: [ensureAuthIs(false)] },
      { path: 'register', component: AuthPage, title: 'Sign up', data: { authType: 'register' }, canActivate: [ensureAuthIs(false)] },
      { path: 'settings', component: SettingsPage, title: 'Settings', canActivate: [ensureAuthIs(true)] },
      { path: 'editor', component: EditorPage, title: 'Editor', canActivate: [ensureAuthIs(true)], resolve: { article: editorArticle } },
      { path: 'editor/:slug', component: EditorPage, title: 'Editor', canActivate: [ensureAuthIs(true)], resolve: { article: editorArticle } },
      { path: 'article/:slug', component: ArticlePage, title: 'Article', resolve: { article: articleResolver } },
      {
        matcher: profileMatcher,
        component: ProfilePage,
        resolve: { profile: profileResolver },
        children: [
          { path: '', pathMatch: 'full', component: ProfileArticlesPage, title: 'Profile', data: { profileState: 'main' } },
          { path: 'favorites', component: ProfileArticlesPage, title: 'Favorites', data: { profileState: 'favorites' } },
        ],
      },
      // $urlRouterProvider.otherwise('/')
      { path: '**', redirectTo: '' },
    ],
  },
];
