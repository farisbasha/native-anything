import { useFavoriteArticle } from '../hooks/useFavoriteArticle';
import type { Article } from '../services/api';
import AppLink from './AppLink';

export default function ArticlesListArticlePreview({ article, onUpdate }: { article: Article; onUpdate: (a: Article) => void }) {
  const { favoriteProcessGoing, favoriteArticle } = useFavoriteArticle(article, onUpdate);
  return (
    <div className="article-preview" data-testid="article-preview">
      <div className="article-meta">
        <AppLink name="profile" params={{ username: article.author.username }}>
          <img alt={article.author.username} src={article.author.image} />
        </AppLink>
        <div className="info">
          <AppLink className="author" name="profile" params={{ username: article.author.username }}>
            {article.author.username}
          </AppLink>
          <span className="date">{new Date(article.createdAt).toDateString()}</span>
        </div>
        <button
          className={`btn btn-sm pull-xs-right ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
          aria-label={article.favorited ? 'Unfavorite article' : 'Favorite article'}
          disabled={favoriteProcessGoing}
          onClick={() => favoriteArticle()}
        >
          <i className="ion-heart" /> {article.favoritesCount}
        </button>
      </div>
      <AppLink className="preview-link" name="article" params={{ slug: article.slug }}>
        <h1>{article.title}</h1>
        <p data-testid="article-description">{article.description}</p>
        <span>Read more...</span>
        <ul className="tag-list">
          {article.tagList.map((tag) => (
            <li key={tag} className="tag-default tag-pill tag-outline">
              {tag}
            </li>
          ))}
        </ul>
      </AppLink>
    </div>
  );
}
