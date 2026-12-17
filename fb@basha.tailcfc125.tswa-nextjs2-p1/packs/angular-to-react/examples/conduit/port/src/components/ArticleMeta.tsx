import type { ReactNode } from 'react';
import type { Article } from '../api';
import { defaultImage, longDate, profilePath } from '../format';
import RouterLink from './RouterLink';

// features/article/components/article-meta: avatar, author, date, then whatever the page projects (<ng-content>).
export default function ArticleMeta({ article, children }: { article: Article; children?: ReactNode }) {
  return (
    <app-article-meta>
      <div className="article-meta">
        <RouterLink to={profilePath(article.author.username)}>
          <img src={defaultImage(article.author.image)} />
        </RouterLink>

        <div className="info">
          <RouterLink className="author" to={profilePath(article.author.username)}>
            {` ${article.author.username} `}
          </RouterLink>
          <span className="date">{` ${longDate(article.createdAt)} `}</span>
        </div>

        {children}
      </div>
    </app-article-meta>
  );
}
