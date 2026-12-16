import { useUserStore } from '../store/user';
import AppLink, { type AppRouteName, type RouteParams } from './AppLink';

interface NavLinkDef {
  name: AppRouteName;
  params?: RouteParams;
  title: string;
  icon?: string;
  display: 'all' | 'anonym' | 'authorized';
}

export default function AppNavigation() {
  const user = useUserStore((s) => s.user);
  const username = user?.username;
  const displayStatus = username ? 'authorized' : 'anonym';
  const all: NavLinkDef[] = [
    { name: 'global-feed', title: 'Home', display: 'all' },
    { name: 'login', title: 'Sign in', display: 'anonym' },
    { name: 'register', title: 'Sign up', display: 'anonym' },
    { name: 'create-article', title: 'New Post', display: 'authorized', icon: 'ion-compose' },
    { name: 'settings', title: 'Settings', display: 'authorized', icon: 'ion-gear-a' },
    { name: 'profile', params: { username }, title: username || '', display: 'authorized' },
  ];
  const navLinks = all.filter((l) => l.display === displayStatus || l.display === 'all');
  return (
    <nav className="navbar navbar-light">
      <div className="container">
        <AppLink className="navbar-brand" name="global-feed">
          conduit
        </AppLink>
        <ul className="nav navbar-nav pull-xs-right">
          {navLinks.map((link) => (
            <li key={link.name} className="nav-item">
              <AppLink className="nav-link" aria-label={link.title} name={link.name} activeClass="active" params={link.params}>
                {link.icon && <i className={link.icon} />} {link.title}
              </AppLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
