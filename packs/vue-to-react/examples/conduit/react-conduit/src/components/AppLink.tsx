// components/AppLink.vue: <RouterLink :to="{ name, params }" :aria-label="name"> -> NavLink with a path builder.
// The Vue component labels every link with its ROUTE NAME unless the caller passes aria-label, so on the web page the
// accessible name of "Need an account?" is "register". A faithful port keeps that (the structural check reads it).
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

export type AppRouteName =
  | 'global-feed' | 'my-feed' | 'tag' | 'article' | 'create-article' | 'edit-article'
  | 'login' | 'register' | 'profile' | 'profile-favorites' | 'settings';

export interface RouteParams {
  tag?: string;
  slug?: string;
  username?: string;
}

export function pathFor(name: AppRouteName, p: RouteParams = {}): string {
  switch (name) {
    case 'global-feed': return '/';
    case 'my-feed': return '/my-feeds';
    case 'tag': return `/tag/${encodeURIComponent(p.tag ?? '')}`;
    case 'article': return `/article/${p.slug}`;
    case 'edit-article': return `/article/${p.slug}/edit`;
    case 'create-article': return '/article/create';
    case 'login': return '/login';
    case 'register': return '/register';
    case 'profile': return `/profile/${encodeURIComponent(p.username ?? '')}`;
    case 'profile-favorites': return `/profile/${encodeURIComponent(p.username ?? '')}/favorites`;
    case 'settings': return '/settings';
  }
}

interface Props {
  name: AppRouteName;
  params?: RouteParams;
  className?: string;
  /** Class added while this route is the current one (Vue: `active-class`). */
  activeClass?: string;
  'aria-label'?: string;
  children: ReactNode;
}

export default function AppLink({ name, params, className, activeClass, children, ...rest }: Props) {
  return (
    <NavLink
      to={pathFor(name, params)}
      end
      aria-label={rest['aria-label'] ?? name}
      className={({ isActive }) => [className, isActive ? activeClass : undefined].filter(Boolean).join(' ') || undefined}
    >
      {children}
    </NavLink>
  );
}
