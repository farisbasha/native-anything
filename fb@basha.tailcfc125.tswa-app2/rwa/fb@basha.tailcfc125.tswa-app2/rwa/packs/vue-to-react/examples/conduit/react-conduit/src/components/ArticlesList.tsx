import { useArticles } from '../hooks/useArticles';
import AppPagination from './AppPagination';
import ArticlesListArticlePreview from './ArticlesListArticlePreview';
import ArticlesListNavigation from './ArticlesListNavigation';

type Feeds = Partial<Record<'useGlobalFeed' | 'useMyFeed' | 'useTagFeed' | 'useUserFeed' | 'useUserFavorited', boolean>>;

// Vue passes the use-* flags through $attrs (v-bind="$attrs"); React passes them as props.
export default function ArticlesList(feeds: Feeds) {
  const { articlesDownloading, articlesCount, articles, updateArticle, page, changePage, tag, username } = useArticles();
  return (
    <>
      <ArticlesListNavigation {...feeds} tag={tag} username={username} />
      {articlesDownloading ? (
        <div className="article-preview">Articles are downloading...</div>
      ) : articles.length === 0 ? (
        <div className="article-preview">No articles are here... yet.</div>
      ) : (
        <>
          {articles.map((article, index) => (
            <ArticlesListArticlePreview key={article.slug} article={article} onUpdate={(a) => updateArticle(index, a)} />
          ))}
          <AppPagination count={articlesCount} page={page} onPageChange={changePage} />
        </>
      )}
    </>
  );
}
