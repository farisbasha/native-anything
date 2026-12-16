import { useNavigate } from 'react-router-dom';
import { useFavoriteArticle } from '../hooks/useFavoriteArticle';
import { useFollow } from '../hooks/useFollow';
import { type Article, api } from '../services/api';
import { useUserStore } from '../store/user';
import AppLink from './AppLink';
import styles from './ArticleDetailMeta.module.css';

export default function ArticleDetailMeta({ article, onUpdate }: { article: Article; onUpdate: (a: Article) => void }) {
  const navigate = useNavigate();
  const user = useUserStore((s) => s.user);
  const isAuthorized = useUserStore((s) => s.isAuthorized);
  const displayEditButton = isAuthorized && user?.username === article.author.username;
  const displayFollowButton = isAuthorized && user?.username !== article.author.username;
  const { favoriteProcessGoing, favoriteArticle } = useFavoriteArticle(article, onUpdate);
  const { followProcessGoing, toggleFollow } = useFollow(article.author.username, article.author.following, (author) =>
    onUpdate({ ...article, author }),
  );
  return (
    <div className="article-meta">
      <AppLink name="profile" params={{ username: article.author.username }}>
        <img alt={article.author.username} src={article.author.image} />
      </AppLink>
      <div className="info">
        <AppLink className="author" name="profile" params={{ username: article.author.username }}>
          {article.author.username}
        </AppLink>
        <span className="date">{new Date(article.createdAt).toLocaleDateString()}</span>
      </div>
      {displayFollowButton && (
        <button
          className={`btn btn-sm btn-outline-secondary ${styles.space}`}
         
          aria-label={article.author.following ? 'Unfollow' : 'Follow'}
          disabled={followProcessGoing}
          onClick={() => toggleFollow()}
        >
          <i className={`ion-plus-round ${styles.space}`} />
          {` ${article.author.following ? 'Unfollow' : 'Follow'} ${article.author.username} `}
        </button>
      )}
      <button
        className={`btn btn-sm ${styles.space} ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
       
        aria-label={article.favorited ? 'Unfavorite article' : 'Favorite article'}
        disabled={favoriteProcessGoing}
        onClick={() => favoriteArticle()}
      >
        <i className={`ion-heart ${styles.space}`} />
        {` ${article.favorited ? 'Unfavorite' : 'Favorite'} Article `}
        <span className="counter">{`(${article.favoritesCount})`}</span>
      </button>
      {displayEditButton && (
        <AppLink className={`btn btn-outline-secondary btn-sm ${styles.space}`} aria-label="Edit article" name="edit-article" params={{ slug: article.slug }}>
          <i className={`ion-edit ${styles.space}`} />
          {' Edit Article '}
        </AppLink>
      )}
      {displayEditButton && (
        <button
          className="btn btn-outline-danger btn-sm"
          aria-label="Delete article"
          onClick={async () => {
            await api.deleteArticle(article.slug);
            navigate('/');
          }}
        >
          <i className="ion-trash-a" />
          {' Delete Article '}
        </button>
      )}
    </div>
  );
}
