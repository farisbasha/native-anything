import { useEffect } from 'react';
import { createHashRouter, type LoaderFunctionArgs, Outlet, redirect, useLocation, useMatches } from 'react-router';

import { Articles, Profiles } from './api';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Article } from './pages/Article';
import { Auth } from './pages/Auth';
import { Editor } from './pages/Editor';
import { Home } from './pages/Home';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';
import { verifyAuth } from './user';

/** `User.ensureAuthIs(bool)`: the wrong state sends the visitor to the home page before the page renders (routing.04). */
const ensureAuthIs = (wanted: boolean) => async () => {
  if ((await verifyAuth()) !== wanted) throw redirect('/');
  return null;
};

// ui-router's `/@:username`: a param inside a segment, which react-router does not match. The segment is read whole and must
// start with `@`; anything else is an unknown address (routing.05).
const profileName = ({ params }: LoaderFunctionArgs) => {
  const at = params.at ?? '';
  if (!at.startsWith('@') || at.length < 2) throw redirect('/');
  return decodeURIComponent(at.slice(1));
};
const loadProfile = async (args: LoaderFunctionArgs) => {
  const name = profileName(args);
  try {
    return await Profiles.get(name);
  } catch {
    throw redirect('/');
  }
};

/** `app` (abstract): `resolve: { auth: User.verifyAuth() }`, then the header, the child state and the footer. */
function Layout() {
  const matches = useMatches();
  const location = useLocation();
  // `$stateChangeSuccess` sets the title from the state's `title`; pages that set their own (article, profile) do it later.
  useEffect(() => {
    const title = (matches[matches.length - 1]?.handle as { title?: string } | undefined)?.title;
    document.title = title ? `${title} \u2014 Conduit` : 'Conduit';
  }, [matches, location.key]);
  return (
    <>
      <Header />
      {'\n'}
      <div>
        {'\n'}
        <Outlet />
      </div>
      {'\n'}
      <Footer />
    </>
  );
}

export const router = createHashRouter([
  {
    element: <Layout />,
    loader: async () => {
      await verifyAuth();
      return null;
    },
    children: [
      { path: '/', element: <Home />, handle: { title: 'Home' } },
      { path: '/login', element: <Auth key="login" type="login" />, loader: ensureAuthIs(false), handle: { title: 'Sign in' } },
      { path: '/register', element: <Auth key="register" type="register" />, loader: ensureAuthIs(false), handle: { title: 'Sign up' } },
      { path: '/settings', element: <Settings />, loader: ensureAuthIs(true), handle: { title: 'Settings' } },
      {
        path: '/editor/:slug?',
        element: <Editor />,
        handle: { title: 'Editor' },
        loader: async ({ params }) => {
          await ensureAuthIs(true)();
          if (!params.slug) return null;
          try {
            return await Articles.get(params.slug);
          } catch {
            throw redirect('/');
          }
        },
      },
      {
        path: '/article/:slug',
        element: <Article />,
        handle: { title: 'Article' },
        loader: async ({ params }) => {
          try {
            return await Articles.get(params.slug ?? '');
          } catch {
            throw redirect('/');
          }
        },
      },
      { path: '/:at', element: <Profile key="main" tab="main" />, loader: loadProfile, handle: { title: 'Profile' } },
      { path: '/:at/favorites', element: <Profile key="favorites" tab="favorites" />, loader: loadProfile, handle: { title: 'Favorites' } },
      // `$urlRouterProvider.otherwise('/')`
      { path: '*', loader: () => redirect('/') },
    ],
  },
]);
