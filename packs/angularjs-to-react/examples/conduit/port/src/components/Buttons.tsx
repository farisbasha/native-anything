import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { Articles, type Article, type Profile, Profiles } from '../api';
import { userStore } from '../user';

/**
 * `<favorite-btn article="..." >content</favorite-btn>`. The original mutates the shared article object (`=` binding), so every
 * view of that article updates; here the owner passes `onChange` (components.03). Signed out, it sends the visitor to the
 * sign-up page and stays "submitting" (the original never resets the flag on that path).
 */
export function FavoriteBtn({
  article,
  onChange,
  className,
  children,
}: {
  article: Article;
  onChange: (a: Article) => void;
  className?: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async () => {
    setBusy(true);
    if (!userStore.current) {
      navigate('/register');
      return;
    }
    if (article.favorited) {
      await Articles.unfavorite(article.slug);
      onChange({ ...article, favorited: false, favoritesCount: article.favoritesCount - 1 });
    } else {
      await Articles.favorite(article.slug);
      onChange({ ...article, favorited: true, favoritesCount: article.favoritesCount + 1 });
    }
    setBusy(false);
  };
  const cls = ['btn btn-sm', busy && 'disabled', article.favorited ? 'btn-primary' : 'btn-outline-primary'].filter(Boolean).join(' ');
  return (
    <favorite-btn className={className}>
      <button className={cls} onClick={submit}>
        {'\n  '}
        <i className="ion-heart" /> <ng-transclude>{children}</ng-transclude>
        {'\n'}
      </button>
      {'\n'}
    </favorite-btn>
  );
}

/** `<follow-btn user="...">`. Text node: `\n  &nbsp;\n  {{ Follow|Unfollow }} {{ username }}\n` after the icon. */
export function FollowBtn({ user, onChange, className }: { user: Profile; onChange: (p: Profile) => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async () => {
    setBusy(true);
    if (!userStore.current) {
      navigate('/register');
      return;
    }
    if (user.following) {
      await Profiles.unfollow(user.username);
      onChange({ ...user, following: false });
    } else {
      await Profiles.follow(user.username);
      onChange({ ...user, following: true });
    }
    setBusy(false);
  };
  const cls = ['btn btn-sm action-btn', busy && 'disabled', user.following ? 'btn-secondary' : 'btn-outline-secondary']
    .filter(Boolean)
    .join(' ');
  return (
    <follow-btn className={className}>
      <button className={cls} onClick={submit}>
        {'\n  '}
        <i className="ion-plus-round" />
        {`\n  \u00a0\n  ${user.following ? 'Unfollow' : 'Follow'} ${user.username}\n`}
      </button>
      {'\n'}
    </follow-btn>
  );
}
