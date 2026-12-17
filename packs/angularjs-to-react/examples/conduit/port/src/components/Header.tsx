import { useLocation } from 'react-router';

import { useCurrentUser } from '../user';
import { authedStyle, SrefLink } from './Link';

/** ui-sref-active: the class when the current state is that link's state (with the same params for the profile link). */
function active(path: string, link: 'home' | 'login' | 'register' | 'editor' | 'settings' | 'profile', username?: string) {
  switch (link) {
    case 'home':
      return path === '/';
    case 'login':
      return path === '/login';
    case 'register':
      return path === '/register';
    case 'editor':
      return path.startsWith('/editor/');
    case 'settings':
      return path === '/settings';
    case 'profile':
      return path === `/@${username}`;
  }
}

export function Header() {
  const user = useCurrentUser();
  const { pathname } = useLocation();
  const cls = (on: boolean) => (on ? 'nav-link active' : 'nav-link');
  return (
    <app-header>
      <nav className="navbar navbar-light">
        {'\n  '}
        <div className="container">
          {'\n\n    '}
          <SrefLink className="navbar-brand" to="/">
            conduit
          </SrefLink>
          {'\n\n    '}
          {'\n    '}
          <ul className="nav navbar-nav pull-xs-right" style={authedStyle(!!user, false)}>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'home'))} to="/">
                {'\n          Home\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'login'))} to="/login">
                {'\n          Sign in\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'register'))} to="/register">
                {'\n          Sign up\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n    '}
          </ul>
          {'\n\n    '}
          {'\n    '}
          <ul className="nav navbar-nav pull-xs-right" style={authedStyle(!!user, true)}>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'home'))} to="/">
                {'\n          Home\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'editor'))} to="/editor/">
                {'\n          '}
                <i className="ion-compose" />
                {'\u00a0New Article\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'settings'))} to="/settings">
                {'\n          '}
                <i className="ion-gear-a" />
                {'\u00a0Settings\n        '}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n      '}
            <li className="nav-item">
              {'\n        '}
              <SrefLink className={cls(active(pathname, 'profile', user?.username))} to={`/@${user?.username ?? ''}`}>
                {'\n          '}
                <img src={user?.image ?? undefined} className="user-pic" />
                {`\n          ${user?.username ?? ''}\n        `}
              </SrefLink>
              {'\n      '}
            </li>
            {'\n\n    '}
          </ul>
          {'\n\n\n  '}
        </div>
      </nav>
    </app-header>
  );
}
