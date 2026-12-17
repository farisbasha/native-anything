import { useEffect, useState } from 'react';

import { type Article, Articles, type ListConfig } from '../api';
import { ArticlePreview } from './ArticlePreview';
import { ClickLink } from './Link';

/**
 * `<article-list limit="..." list-config="...">`. The original listens to `setListTo` (broadcast by the home page: the list is
 * emptied, the page goes back to 1) and `setPageTo` (emitted by the pagination: the old list stays while the page loads)
 * (components.10). Here the parent passes a new `config` object for a new list; the page is local.
 */
export function ArticleList({ limit, config }: { limit: number; config: ListConfig }) {
  const [list, setList] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined);

  // a new list config: empty list, page 1, total pages unknown
  useEffect(() => {
    setList([]);
    setPage(1);
    setTotalPages(undefined);
  }, [config]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    Articles.query(config, limit, page).then((res) => {
      if (!live) return;
      setLoading(false);
      setList(res.articles);
      setTotalPages(Math.ceil(res.articlesCount / limit));
    });
    return () => {
      live = false;
    };
  }, [config, limit, page]);

  const pages = Array.from({ length: totalPages ?? 0 }, (_, i) => i + 1);
  return (
    <article-list>
      {list.map((a, i) => (
        <ArticlePreview
          key={`${a.slug}-${i}`}
          article={a}
          onChange={(next) => setList((l) => l.map((x, j) => (j === i ? next : x)))}
        />
      ))}
      {'\n\n'}
      <div className={loading ? 'article-preview' : 'article-preview ng-hide'}>{'\n  Loading articles...\n'}</div>
      {'\n\n'}
      <div className={!loading && !list.length ? 'article-preview' : 'article-preview ng-hide'}>
        {'\n  No articles are here... yet.\n'}
      </div>
      {'\n\n'}
      {/* `ng-hide="totalPages <= 1"`: with the total still unknown the empty pagination is shown, as in the original. */}
      <list-pagination className={totalPages !== undefined && totalPages <= 1 ? 'ng-hide' : undefined}>
        <nav>
          {'\n  '}
          <ul className="pagination">
            {'\n\n    '}
            {pages.map((n) => (
              <li key={n} className={n === page ? 'page-item active' : 'page-item'} onClick={() => setPage(n)}>
                {'\n\n      '}
                <ClickLink className="page-link" onActivate={() => undefined}>
                  {String(n)}
                </ClickLink>
                {'\n\n    '}
              </li>
            ))}
            {'\n\n  '}
          </ul>
          {'\n'}
        </nav>
        {'\n'}
      </list-pagination>
      {'\n'}
    </article-list>
  );
}
