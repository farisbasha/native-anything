import { useEffect, useState } from 'react';

import { type ListConfig, Tags } from '../api';
import { ArticleList } from '../components/ArticleList';
import { authedStyle, ClickLink } from '../components/Link';
import { useCurrentUser, userStore } from '../user';

export function Home() {
  const user = useCurrentUser();
  // `HomeCtrl`: the visitor's feed when signed in, the global feed otherwise (read once, when the page is entered).
  const [config, setConfig] = useState<ListConfig>(() => ({ type: userStore.current ? 'feed' : 'all' }));
  const [tags, setTags] = useState<string[] | undefined>(undefined);
  const [tagsLoaded, setTagsLoaded] = useState(false);
  useEffect(() => {
    Tags.getAll().then((t) => {
      setTagsLoaded(true);
      setTags(t);
    });
  }, []);
  const tag = config.filters?.tag;
  const tabClass = (on: boolean) => (on ? 'nav-link active' : 'nav-link');
  return (
    <div className="home-page">
      {'\n\n  '}
      <div className="banner" style={authedStyle(!!user, false)}>
        <div className="container">
          <h1 className="logo-font">conduit</h1>
          <p>A place to share your knowledge.</p>
        </div>
      </div>
      {'\n\n  '}
      <div className="container page">
        <div className="row">
          {'\n\n\n      '}
          <div className="col-md-9">
            <div className="feed-toggle">
              <ul className="nav nav-pills outline-active">
                {'\n\n            '}
                <li className="nav-item" style={authedStyle(!!user, true)}>
                  <ClickLink className={tabClass(config.type === 'feed')} onActivate={() => setConfig({ type: 'feed' })}>
                    {'\n                Your Feed\n              '}
                  </ClickLink>
                </li>
                {'\n\n            '}
                <li className="nav-item">
                  <ClickLink
                    className={tabClass(config.type === 'all' && !config.filters)}
                    onActivate={() => setConfig({ type: 'all' })}
                  >
                    {'\n                Global Feed\n              '}
                  </ClickLink>
                </li>
                {'\n\n            '}
                <li className={tag ? 'nav-item' : 'nav-item ng-hide'}>
                  <a href="" className="nav-link active" onClick={(e) => e.preventDefault()}>
                    <i className="ion-pound" />
                    {` ${tag ?? ''}\n              `}
                  </a>
                </li>
                {'\n\n          '}
              </ul>
            </div>
            {'\n\n        '}
            <ArticleList limit={10} config={config} />
          </div>
          {'\n\n      '}
          <div className="col-md-3">
            <div className="sidebar">
              {'\n\n          '}
              <p>Popular Tags</p>
              {'\n\n          '}
              <div className={tags ? 'tag-list' : 'tag-list ng-hide'}>
                {'\n            '}
                {(tags ?? []).map((t, i) => (
                  <ClickLink
                    key={`${t}-${i}`}
                    className="tag-default tag-pill"
                    onActivate={() => setConfig({ type: 'all', filters: { tag: t } })}
                  >
                    {t}
                  </ClickLink>
                ))}
                {'\n          '}
              </div>
              {'\n\n          '}
              <div className={tagsLoaded ? 'ng-hide' : undefined}>{'\n            Loading tags...\n          '}</div>
              {'\n\n          '}
              <div className={tagsLoaded && !tags?.length ? 'post-preview' : 'post-preview ng-hide'}>
                {'\n            No tags are here... yet.\n          '}
              </div>
              {'\n\n        '}
            </div>
          </div>
          {'\n\n      '}
          {'\n    '}
        </div>
      </div>
      {'\n\n'}
    </div>
  );
}
