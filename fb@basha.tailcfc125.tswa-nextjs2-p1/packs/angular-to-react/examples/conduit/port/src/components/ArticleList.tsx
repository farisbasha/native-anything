import { useEffect, useRef, useState } from 'react';
import { type Article, type ArticleListConfig, api } from '../api';
import ArticlePreview from './ArticlePreview';
import RouterLink from './RouterLink';

interface Props {
  limit: number;
  config: ArticleListConfig;
  /** Home passes the page from the URL; the profile lists keep their own. */
  currentPage?: number;
  isFollowingFeed?: boolean;
  onPageChange?: (page: number) => void;
}

// features/article/components/article-list: loading text, previews, the empty message, the page buttons.
export default function ArticleList({ limit, config, currentPage, isFollowingFeed = false, onPageChange }: Props) {
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<Article[]>([]);
  const [localPage, setLocalPage] = useState(1);
  const [totalPages, setTotalPages] = useState<number[]>([]);
  const page = currentPage ?? localPage;
  const key = JSON.stringify(config);
  const lastKey = useRef(key);

  useEffect(() => {
    // a new config starts at page 1 unless the page was handed in with it
    if (lastKey.current !== key && currentPage === undefined && localPage !== 1) {
      lastKey.current = key;
      setLocalPage(1);
      return;
    }
    lastKey.current = key;
    let live = true;
    setLoading(true);
    setResults([]);
    api
      .queryArticles({ ...config, filters: { ...config.filters, limit, offset: limit * (page - 1) } })
      .then((data) => {
        if (!live) return;
        setLoading(false);
        setResults(data.articles);
        setTotalPages(Array.from(new Array(Math.ceil(data.articlesCount / limit)), (_, i) => i + 1));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, page, limit]);

  const setPageTo = (n: number) => {
    if (n === page) return;
    setLocalPage(n);
    onPageChange?.(n);
  };

  return (
    <app-article-list>
      {loading && <div className="article-preview">Loading articles...</div>}

      {!loading && (
        <>
          {results.length === 0 ? (
            <div className="article-preview empty-feed-message">
              {isFollowingFeed ? (
                <>
                  {' Your feed is empty. Follow some users to see their articles here, or check out the '}
                  <RouterLink to="/">Global Feed</RouterLink>
                  {'! '}
                </>
              ) : (
                ' No articles are here... yet. '
              )}
            </div>
          ) : (
            results.map((a) => <ArticlePreview key={a.slug} article={a} />)
          )}

          <nav>
            <ul className="pagination">
              {totalPages.map((n) => (
                <li key={n} className={n === page ? 'page-item active' : 'page-item'}>
                  <button type="button" className="page-link" onClick={() => setPageTo(n)} style={{ cursor: 'pointer' }}>
                    {` ${n} `}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </app-article-list>
  );
}
