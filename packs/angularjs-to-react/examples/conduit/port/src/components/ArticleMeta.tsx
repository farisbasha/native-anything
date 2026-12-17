import type { ReactNode } from 'react';

import type { Article } from '../api';
import { longDate } from '../format';
import { SrefLink } from './Link';

/** `<article-meta article="...">` with its transcluded content inside `<ng-transclude>` (components.07). */
export function ArticleMeta({ article, children }: { article: Article; children: ReactNode }) {
  const to = `/@${article.author.username}`;
  return (
    <article-meta>
      <div className="article-meta">
        {'\n  '}
        <SrefLink to={to}>
          {'\n    '}
          <img src={article.author.image ?? undefined} />
          {'\n  '}
        </SrefLink>
        {'\n\n  '}
        <div className="info">
          {'\n    '}
          <SrefLink className="author" to={to}>
            {article.author.username}
          </SrefLink>
          {'\n    '}
          <span className="date">{longDate(article.createdAt)}</span>
          {'\n  '}
        </div>
        {'\n\n  '}
        <ng-transclude>{children}</ng-transclude>
        {'\n'}
      </div>
      {'\n'}
    </article-meta>
  );
}
