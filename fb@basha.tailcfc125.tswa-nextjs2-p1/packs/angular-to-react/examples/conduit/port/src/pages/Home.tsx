import { useEffect, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { api, type ArticleListConfig } from '../api';
import { useAuth } from '../auth';
import ArticleList from '../components/ArticleList';
import RouterLink from '../components/RouterLink';

// features/article/pages/home. Routes "" and "tag/:tag". ?feed=following is the signed-in feed, ?page=n the page.
export default function Home() {
  const { state } = useAuth();
  const isAuthenticated = state === 'authenticated';
  const { tag } = useParams();
  const [query, setQuery] = useSearchParams();
  const feed = query.get('feed');
  const page = query.get('page') ? Number.parseInt(query.get('page') as string, 10) : 1;

  const [tags, setTags] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    api.getTags().then((t) => live && setTags(t));
    return () => {
      live = false;
    };
  }, []);

  if (feed === 'following' && !isAuthenticated) return <Navigate to="/login" replace />;

  const config: ArticleListConfig = tag
    ? { type: 'all', filters: { tag } }
    : { type: feed === 'following' ? 'feed' : 'all', filters: {} };
  const isFollowingFeed = config.type === 'feed';

  const onPageChange = (p: number) => {
    const next = new URLSearchParams();
    if (feed) next.set('feed', feed);
    if (p > 1) next.set('page', String(p));
    setQuery(next);
  };

  return (
    <>
      <router-outlet />
      <app-home-page>
        <div className="home-page">
          {!isAuthenticated && (
            <div className="banner">
              <div className="container">
                <h1 className="logo-font">
                  <img src="assets/conduit-logo.svg" alt="Conduit" className="banner-logo" />
                </h1>
                <p>
                  {' This is the '}
                  <a href="https://github.com/realworld-apps/angular-realworld-example-app">Angular frontend</a>
                  {' demo from the '}
                  <a href="https://github.com/realworld-apps/realworld">Realworld</a>
                  {' project.'}
                  <br />
                  {' This demo is connected to a demo backend that enforces session isolation. '}
                </p>
              </div>
            </div>
          )}

          <div className="container page">
            <div className="row">
              <div className="col-md-9">
                <div className="feed-toggle">
                  <ul className="nav nav-pills outline-active">
                    {isAuthenticated && (
                      <li className="nav-item">
                        <a
                          className={config.type === 'feed' ? 'nav-link active' : 'nav-link'}
                          href="/?feed=following"
                          onClick={(e) => {
                            e.preventDefault();
                            setQuery({ feed: 'following' });
                          }}
                        >
                          {' Your Feed '}
                        </a>
                      </li>
                    )}
                    <li className="nav-item">
                      <RouterLink className={config.type === 'all' && !config.filters.tag ? 'nav-link active' : 'nav-link'} to="/">
                        {' Global Feed '}
                      </RouterLink>
                    </li>
                    <li className="nav-item" hidden={!config.filters.tag}>
                      <a className="nav-link active">
                        <i className="ion-pound" />
                        {` ${config.filters.tag ?? ''} `}
                      </a>
                    </li>
                  </ul>
                </div>

                <ArticleList limit={10} config={config} currentPage={page} isFollowingFeed={isFollowingFeed} onPageChange={onPageChange} />
              </div>

              {tags && (
                <div className="col-md-3">
                  <div className="sidebar">
                    <p>Popular Tags</p>

                    <div className="tag-list">
                      {tags.map((t) => (
                        <RouterLink className="tag-default tag-pill" to={`/tag/${encodeURIComponent(t)}`} key={t}>
                          {` ${t} `}
                        </RouterLink>
                      ))}
                    </div>

                    <div hidden>Loading tags...</div>

                    <div hidden={tags.length > 0}>No tags are here... yet.</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </app-home-page>
    </>
  );
}
