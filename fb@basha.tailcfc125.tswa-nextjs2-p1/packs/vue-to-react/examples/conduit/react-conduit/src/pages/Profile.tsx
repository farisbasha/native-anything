import { useParams } from 'react-router-dom';
import AppLink from '../components/AppLink';
import ArticlesList from '../components/ArticlesList';
import { useFollow } from '../hooks/useFollow';
import { useProfile } from '../hooks/useProfile';
import { useUserStore } from '../store/user';
import styles from './Profile.module.css';

export default function Profile() {
  const { username = '' } = useParams();
  const { profile, updateProfile } = useProfile(username);
  const { followProcessGoing, toggleFollow } = useFollow(username, profile?.following ?? false, updateProfile);
  const user = useUserStore((s) => s.user);
  const isAuthorized = useUserStore((s) => s.isAuthorized);
  const showEdit = isAuthorized && user?.username === username;
  const showFollow = user?.username !== username;

  return (
    <div className="profile-page">
      <div className="user-info">
        <div className="container">
          <div className="row">
            <div className="col-xs-12 col-md-10 offset-md-1">
              {!profile ? (
                <div className={styles.alignLeft}>Profile is downloading...</div>
              ) : (
                <>
                  <img className="user-img" alt={profile.username} src={profile.image} />
                  <h4>{profile.username}</h4>
                  {profile.bio && <p>{profile.bio}</p>}
                  {showEdit && (
                    <AppLink className="btn btn-sm btn-outline-secondary action-btn" aria-label="Edit profile settings" name="settings">
                      <i className={`ion-gear-a ${styles.space}`} /> Edit profile settings
                    </AppLink>
                  )}
                  {showFollow && (
                    <button className="btn btn-sm btn-outline-secondary action-btn" disabled={followProcessGoing} onClick={() => toggleFollow()}>
                      <i className={`ion-plus-round ${styles.space}`} /> {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="container">
        <div className="row">
          <div className="col-xs-12 col-md-10 offset-md-1">
            <ArticlesList useUserFavorited useUserFeed />
          </div>
        </div>
      </div>
    </div>
  );
}
