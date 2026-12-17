import { useAuth } from '../auth';
import { defaultImage, profilePath } from '../format';
import RouterLink from './RouterLink';

const NBSP = ' ';

// core/layout/header.component.html. Whitespace: Angular keeps one space around interpolated text and drops whitespace-only
// nodes, so " Home " is one text node and `<i/>&nbsp;New Article` is " New Article".
export default function Header() {
  const { state, user } = useAuth();
  return (
    <app-layout-header>
      <nav className="navbar navbar-light">
        <div className="container">
          <RouterLink className="navbar-brand" to="/">
            <img src="assets/conduit-logo.svg" alt="Conduit" className="navbar-logo" />
          </RouterLink>

          {state === 'unauthenticated' && (
            <ul className="nav navbar-nav pull-xs-right">
              <li className="nav-item">
                <RouterLink className="nav-link" to="/">{' Home '}</RouterLink>
              </li>
              <li className="nav-item">
                <RouterLink className="nav-link" to="/login" activeClass>{' Sign in '}</RouterLink>
              </li>
              <li className="nav-item">
                <RouterLink className="nav-link nav-signup" to="/register" activeClass>{' Sign up '}</RouterLink>
              </li>
            </ul>
          )}

          {(state === 'authenticated' || state === 'unavailable') && (
            <ul className="nav navbar-nav pull-xs-right">
              <li className="nav-item">
                <RouterLink className="nav-link" to="/" activeClass exact>{' Home '}</RouterLink>
              </li>
              <li className="nav-item">
                <RouterLink className="nav-link" to="/editor" activeClass>
                  <i className="ion-compose" />
                  {`${NBSP}New Article`}
                </RouterLink>
              </li>
              <li className="nav-item">
                <RouterLink className="nav-link" to="/settings" activeClass>
                  <i className="ion-gear-a" />
                  {`${NBSP}Settings`}
                </RouterLink>
              </li>
              {state === 'authenticated' && user && (
                <li className="nav-item">
                  <RouterLink className="nav-link" to={profilePath(user.username)} activeClass>
                    <img src={defaultImage(user.image)} className="user-pic" />
                    {` ${user.username} `}
                  </RouterLink>
                </li>
              )}
              {state === 'unavailable' && (
                <li className="nav-item">
                  <span className="nav-link" title="Auth unavailable - retrying automatically">
                    <i className="ion-load-c" />
                    {`${NBSP}Connecting...`}
                  </span>
                </li>
              )}
            </ul>
          )}

          {state === 'loading' && (
            <ul className="nav navbar-nav pull-xs-right">
              <li className="nav-item">
                <RouterLink className="nav-link" to="/">{' Home '}</RouterLink>
              </li>
              <li className="nav-item">
                <span className="nav-link">Loading...</span>
              </li>
            </ul>
          )}
        </div>
      </nav>
    </app-layout-header>
  );
}
