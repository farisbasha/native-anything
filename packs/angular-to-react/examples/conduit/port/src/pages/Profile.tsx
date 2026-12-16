import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { type ApiError, api, type Errors, type Profile as ProfileModel } from '../api';
import { useAuth } from '../auth';
import ArticleList from '../components/ArticleList';
import FollowButton from '../components/FollowButton';
import ListErrors from '../components/ListErrors';
import RouterLink from '../components/RouterLink';
import { defaultImage, profilePath } from '../format';

// features/profile: the profile page with two child routes (":username" = My Posts, ":username/favorites").
export default function Profile() {
  const { username = '' } = useParams();
  const favorites = useLocation().pathname.replace(/\/+$/, '').endsWith('/favorites');
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileModel | null>(null);
  const [errors, setErrors] = useState<Errors | null>(null);

  useEffect(() => {
    let live = true;
    api
      .getProfile(username)
      .then((p) => live && setProfile(p))
      .catch((err: ApiError) => live && setErrors(err.errors ? err : { errors: { error: ['Failed to load profile'] } }));
    return () => {
      live = false;
    };
  }, [username]);

  const isUser = !!profile && profile.username === user?.username;

  return (
    <>
      <router-outlet />
      <app-profile-page>
        <div className="profile-page">
          {errors && (
            <div className="container">
              <div className="row">
                <div className="col-xs-12 col-md-10 offset-md-1">
                  <ListErrors errors={errors} />
                </div>
              </div>
            </div>
          )}
          {profile && (
            <>
              <div className="user-info">
                <div className="container">
                  <div className="row">
                    <div className="col-xs-12 col-md-10 offset-md-1">
                      <img src={defaultImage(profile.image)} className="user-img" />
                      <h4>{profile.username}</h4>
                      <p>{profile.bio ?? ''}</p>
                      {!isUser && <FollowButton profile={profile} onToggle={setProfile} />}
                      {isUser && (
                        <RouterLink to="/settings" className="btn btn-sm btn-outline-secondary action-btn">
                          <i className="ion-gear-a" />
                          {' Edit Profile Settings '}
                        </RouterLink>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="container">
                <div className="row">
                  <div className="col-xs-12 col-md-10 offset-md-1">
                    <div className="articles-toggle">
                      <ul className="nav nav-pills outline-active">
                        <li className="nav-item">
                          <RouterLink className="nav-link" to={profilePath(profile.username)} activeClass exact>
                            {' My Posts '}
                          </RouterLink>
                        </li>
                        <li className="nav-item">
                          <RouterLink className="nav-link" to={profilePath(profile.username, 'favorites')} activeClass exact>
                            {' Favorited Posts '}
                          </RouterLink>
                        </li>
                      </ul>
                    </div>

                    <router-outlet />
                    {favorites ? (
                      <app-profile-favorites key="favorites">
                        <ArticleList limit={10} config={{ type: 'all', filters: { favorited: profile.username } }} />
                      </app-profile-favorites>
                    ) : (
                      <app-profile-articles key="articles">
                        <ArticleList limit={10} config={{ type: 'all', filters: { author: profile.username } }} />
                      </app-profile-articles>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </app-profile-page>
    </>
  );
}
