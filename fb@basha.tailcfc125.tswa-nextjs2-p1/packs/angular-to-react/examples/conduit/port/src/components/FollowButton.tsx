import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Profile } from '../api';
import { useAuth } from '../auth';

const NBSP = ' ';

// features/profile/components/follow-button. The text after the icon is ONE text node: " &nbsp; Follow name ".
export default function FollowButton({ profile, onToggle }: { profile: Profile; onToggle: (p: Profile) => void }) {
  const { state } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const toggle = () => {
    setSubmitting(true);
    if (state !== 'authenticated') {
      navigate('/login');
      return;
    }
    (profile.following ? api.unfollow(profile.username) : api.follow(profile.username))
      .then((p) => {
        setSubmitting(false);
        onToggle(p);
      })
      .catch(() => setSubmitting(false));
  };

  return (
    <app-follow-button>
      <button
        type="button"
        className={['btn btn-sm action-btn', submitting ? 'disabled' : '', profile.following ? 'btn-secondary' : 'btn-outline-secondary']
          .filter(Boolean)
          .join(' ')}
        onClick={toggle}
      >
        <i className="ion-plus-round" />
        {` ${NBSP} ${profile.following ? 'Unfollow' : 'Follow'} ${profile.username} `}
      </button>
    </app-follow-button>
  );
}
