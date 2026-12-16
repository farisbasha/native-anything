import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Article, api } from '../services/api';
import renderMarkdown from '../utils/markdown';
import ArticleDetailMeta from './ArticleDetailMeta';

export default function ArticleDetail() {
  const { slug = '' } = useParams();
  const [article, setArticle] = useState<Article | null>(null);
  useEffect(() => {
    api.getArticle(slug).then((r) => setArticle(r.article));
  }, [slug]);
  const body = useMemo(() => renderMarkdown(article?.body), [article?.body]);
  if (!article) return <div className="container page">Article is downloading...</div>;
  return (
    <>
      <div className="banner" data-testid="article-banner">
        <div className="container">
          <h1>{article.title}</h1>
          <ArticleDetailMeta article={article} onUpdate={setArticle} />
        </div>
      </div>
      <div className="container page">
        <div className="row article-content">
          <div id="article-content" className="col-md-12" data-testid="article-body" dangerouslySetInnerHTML={{ __html: body }} />
          <ul className="tag-list">
            {article.tagList.map((tag) => (
              <li key={tag} className="tag-default tag-pill tag-outline" data-testid="article-tag">
                {tag}
              </li>
            ))}
          </ul>
        </div>
        <hr />
        <div className="article-actions" data-testid="article-actions">
          <ArticleDetailMeta article={article} onUpdate={setArticle} />
        </div>
      </div>
    </>
  );
}
