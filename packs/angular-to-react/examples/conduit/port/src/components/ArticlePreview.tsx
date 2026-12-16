import { useState } from 'react';
import type { Article } from '../api';
import ArticleMeta from './ArticleMeta';
import FavoriteButton from './FavoriteButton';
import RouterLink from './RouterLink';

// features/article/components/article-preview. The count is the projected label of the favourite button: " 3 ".
export default function ArticlePreview({ article: initial }: { article: Article }) {
  const [article, setArticle] = useState(initial);
  const toggleFavorite = (favorited: boolean) =>
    setArticle((a) => ({ ...a, favorited, favoritesCount: favorited ? a.favoritesCount + 1 : a.favoritesCount - 1 }));

  return (
    <app-article-preview>
      <div className="article-preview">
        <ArticleMeta article={article}>
          <FavoriteButton article={article} onToggle={toggleFavorite} className="pull-xs-right">
            {` ${article.favoritesCount} `}
          </FavoriteButton>
        </ArticleMeta>

        <RouterLink className="preview-link" to={`/article/${article.slug}`}>
          <h1>{article.title}</h1>
          <p>{article.description}</p>
          <span>Read more...</span>
          <ul className="tag-list">
            {article.tagList.map((tag) => (
              <li className="tag-default tag-pill tag-outline" key={tag}>
                {` ${tag} `}
              </li>
            ))}
          </ul>
        </RouterLink>
      </div>
    </app-article-preview>
  );
}
