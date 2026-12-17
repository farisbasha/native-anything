import { useEffect, useMemo, useState } from 'react';
import { useLoaderData } from 'react-router';

import type { ListConfig, Profile as ProfileData } from '../api';
import { ArticleList } from '../components/ArticleList';
import { FollowBtn } from '../components/Buttons';
import { SrefLink } from '../components/Link';
import { userStore } from '../user';

/** `app.profile` (abstract, resolves the profile) with its two child states `main` (`/@name`) and `favorites` (`/@name/favorites`). */
export function Profile({ tab }: { tab: 'main' | 'favorites' }) {
  const loaded = useLoaderData() as ProfileData;
  const [profile, setProfile] = useState(loaded);
  const [isUser] = useState(() => !!userStore.current && userStore.current.username === loaded.username);
  // `ProfileArticlesCtrl`: a new list for each child state
  const config = useMemo<ListConfig>(
    () => ({ type: 'all', filters: tab === 'main' ? { author: loaded.username } : { favorited: loaded.username } }),
    [tab, loaded.username],
  );
  useEffect(() => {
    document.title = `${tab === 'main' ? `@${loaded.username}` : `Articles favorited by ${loaded.username}`} \u2014 Conduit`;
  }, [tab, loaded.username]);
  const base = `/@${profile.username}`;
  return (
    <div className="profile-page">
      {'\n\n  '}
      {'\n  '}
      <div className="user-info">
        {'\n    '}
        <div className="container">
          {'\n      '}
          <div className="row">
            {'\n        '}
            <div className="col-xs-12 col-md-10 offset-md-1">
              {'\n\n          '}
              <img src={loaded.image ?? undefined} className="user-img" />
              {'\n          '}
              <h4>{loaded.username}</h4>
              {'\n          '}
              <p>{loaded.bio}</p>
              {'\n\n          '}
              <SrefLink to="/settings" className={isUser ? 'btn btn-sm btn-outline-secondary action-btn' : 'btn btn-sm btn-outline-secondary action-btn ng-hide'}>
                {'\n            '}
                <i className="ion-gear-a" />
                {' Edit Profile Settings\n          '}
              </SrefLink>
              {'\n\n          '}
              <FollowBtn user={profile} onChange={setProfile} className={isUser ? 'ng-hide' : undefined} />
              {'\n\n        '}
            </div>
            {'\n      '}
          </div>
          {'\n    '}
        </div>
        {'\n  '}
      </div>
      {'\n\n  '}
      {'\n  '}
      <div className="container">
        {'\n    '}
        <div className="row">
          {'\n\n      '}
          <div className="col-xs-12 col-md-10 offset-md-1">
            {'\n\n        '}
            {'\n        '}
            <div className="articles-toggle">
              {'\n          '}
              <ul className="nav nav-pills outline-active">
                {'\n\n            '}
                <li className="nav-item">
                  {'\n              '}
                  <SrefLink className={tab === 'main' ? 'nav-link active' : 'nav-link'} to={base}>
                    {'\n                My Articles\n              '}
                  </SrefLink>
                  {'\n            '}
                </li>
                {'\n\n            '}
                <li className="nav-item">
                  {'\n              '}
                  <SrefLink className={tab === 'favorites' ? 'nav-link active' : 'nav-link'} to={`${base}/favorites`}>
                    {'\n                Favorited Articles\n              '}
                  </SrefLink>
                  {'\n            '}
                </li>
                {'\n\n          '}
              </ul>
              {'\n        '}
            </div>
            {'\n\n        '}
            {'\n        '}
            <div>
              <ArticleList limit={5} config={config} />
              {'\n'}
            </div>
            {'\n      '}
          </div>
          {'\n    '}
          {'\n    '}
        </div>
        {'\n  '}
      </div>
      {'\n'}
    </div>
  );
}
