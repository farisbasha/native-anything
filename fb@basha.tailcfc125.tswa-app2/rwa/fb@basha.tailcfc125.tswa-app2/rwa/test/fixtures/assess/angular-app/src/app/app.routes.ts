import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: '', loadComponent: () => import('./home.component').then((m) => m.HomeComponent) },
  { path: 'article/:slug', loadComponent: () => import('./article.component').then((m) => m.ArticleComponent), canActivate: [auth] },
  { path: 'settings', loadComponent: () => import('./settings.component').then((m) => m.SettingsComponent) },
];
