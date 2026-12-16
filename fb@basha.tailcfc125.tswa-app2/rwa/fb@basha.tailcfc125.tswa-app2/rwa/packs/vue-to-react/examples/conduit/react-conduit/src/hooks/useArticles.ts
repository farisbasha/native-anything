// composable/use-articles.ts. watch(route...) -> values derived from the route; watch(metaChanged/page) -> useEffect.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { type Article, api, pageToOffset } from '../services/api';
import useAsync from './useAsync';

export type ArticlesType = 'global-feed' | 'my-feed' | 'tag-feed' | 'user-feed' | 'user-favorites-feed';

// The Vue app maps route names to feed types; here the same mapping reads the matched path.
function feedTypeOf(pathname: string): ArticlesType {
  if (pathname.startsWith('/my-feeds')) return 'my-feed';
  if (pathname.startsWith('/tag/')) return 'tag-feed';
  if (/^\/profile\/[^/]+\/favorites/.test(pathname)) return 'user-favorites-feed';
  if (pathname.startsWith('/profile/')) return 'user-feed';
  return 'global-feed';
}

export function useArticles() {
  const { pathname } = useLocation();
  const params = useParams();
  const articlesType = feedTypeOf(pathname);
  const tag = params.tag ?? '';
  const username = params.username ?? '';

  const [articles, setArticles] = useState<Article[]>([]);
  const [articlesCount, setArticlesCount] = useState(0);
  const [page, setPage] = useState(1);

  const fetchArticles = useCallback(async () => {
    setArticles([]);
    let p: ReturnType<typeof api.getArticles> | null = null;
    if (articlesType === 'my-feed') p = api.getFeed(pageToOffset(page));
    else if (articlesType === 'tag-feed' && tag) p = api.getArticles({ tag, ...pageToOffset(page) });
    else if (articlesType === 'user-feed' && username) p = api.getArticles({ author: username, ...pageToOffset(page) });
    else if (articlesType === 'user-favorites-feed' && username)
      p = api.getArticles({ favorited: username, ...pageToOffset(page) });
    else if (articlesType === 'global-feed') p = api.getArticles(pageToOffset(page));
    if (p === null) {
      console.error(`Articles type "${articlesType}" not supported`);
      return;
    }
    const res = await p;
    setArticles(res.articles);
    setArticlesCount(res.articlesCount);
  }, [articlesType, tag, username, page]);

  const { active: articlesDownloading, run } = useAsync(fetchArticles);

  // Vue: watch(metaChanged) resets to page 1; watch(page) refetches. One effect covers both here.
  const meta = `${articlesType}-${username}-${tag}`;
  const lastMeta = useRef(meta);
  useEffect(() => {
    if (lastMeta.current !== meta) {
      lastMeta.current = meta;
      if (page !== 1) {
        setPage(1);
        return;
      }
    }
    run().catch(() => undefined);
  }, [meta, page, run]);

  const updateArticle = (index: number, article: Article) =>
    setArticles((list) => list.map((a, i) => (i === index ? article : a)));

  return { articlesDownloading, articles, articlesCount, page, changePage: setPage, updateArticle, tag, username };
}
