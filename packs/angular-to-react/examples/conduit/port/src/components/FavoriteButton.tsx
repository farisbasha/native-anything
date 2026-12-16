import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Article } from '../api';
import { useAuth } from '../auth';

interface Props {
  article: Article;
  onToggle: (favorited: boolean) => void;
  className?: string;
  children: ReactNode;
}

// features/article/components/favorite-button. Signed out: go to /register. The projected label follows the icon.
export default function FavoriteButton({ article, onToggle, className, children }: Props) {
  const { state } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const toggle = () => {
    setSubmitting(true);
    if (state !== 'authenticated') {
      navigate('/register');
      return;
    }
    (article.favorited ? api.unfavorite(article.slug) : api.favorite(article.slug))
      .then(() => {
        setSubmitting(false);
        onToggle(!article.favorited);
      })
      .catch(() => setSubmitting(false));
  };

  return (
    <app-favorite-button className={className}>
      <button
        type="button"
        className={['btn btn-sm', submitting ? 'disabled' : '', article.favorited ? 'btn-primary' : 'btn-outline-primary']
          .filter(Boolean)
          .join(' ')}
        onClick={toggle}
      >
        <i className="ion-heart" />
        {children}
      </button>
    </app-favorite-button>
  );
}
