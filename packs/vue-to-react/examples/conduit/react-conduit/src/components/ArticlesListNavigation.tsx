import { useUserStore } from '../store/user';
import AppLink, { type AppRouteName, type RouteParams } from './AppLink';
import type { ArticlesType } from '../hooks/useArticles';

interface Props {
  useGlobalFeed?: boolean;
  useMyFeed?: boolean;
  useTagFeed?: boolean;
  useUserFeed?: boolean;
  useUserFavorited?: boolean;
  tag: string;
  username: string;
}

interface Link {
  name: ArticlesType;
  routeName: AppRouteName;
  routeParams?: RouteParams;
  title: string;
  icon?: string;
}

export default function ArticlesListNavigation(props: Props) {
  const isAuthorized = useUserStore((s) => s.isAuthorized);
  const all: Link[] = [
    { name: 'global-feed', routeName: 'global-feed', title: 'Global Feed' },
    { name: 'my-feed', routeName: 'my-feed', title: 'Your Feed' },
    { name: 'tag-feed', routeName: 'tag', routeParams: { tag: props.tag }, title: props.tag, icon: 'ion-pound' },
    { name: 'user-feed', routeName: 'profile', routeParams: { username: props.username }, title: 'My articles' },
    { name: 'user-favorites-feed', routeName: 'profile-favorites', routeParams: { username: props.username }, title: 'Favorited Articles' },
  ];
  const show: Record<ArticlesType, boolean> = {
    'global-feed': !!props.useGlobalFeed,
    'my-feed': !!props.useMyFeed && isAuthorized,
    'tag-feed': !!props.useTagFeed && props.tag !== '',
    'user-feed': !!props.useUserFeed && props.username !== '',
    'user-favorites-feed': !!props.useUserFavorited && props.username !== '',
  };
  return (
    <div className="articles-toggle">
      <ul className="nav nav-pills outline-active">
        {all.filter((l) => show[l.name]).map((link) => (
          <li key={link.name} className="nav-item">
            <AppLink className="nav-link" name={link.routeName} activeClass="active" params={link.routeParams}>
              {link.icon && <i className={link.icon} />} {link.title}
            </AppLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
