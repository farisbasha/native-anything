import type { Article } from '../api';
import { ArticleMeta } from './ArticleMeta';
import { FavoriteBtn } from './Buttons';
import { SrefLink } from './Link';

export function ArticlePreview({ article, onChange }: { article: Article; onChange: (a: Article) => void }) {
  return (
    <article-preview>
      <div className="article-preview">
        {'\n  '}
        <ArticleMeta article={article}>
          {'\n    '}
          <FavoriteBtn article={article} onChange={onChange} className="pull-xs-right">
            {/* AngularJS 1.5 wraps transcluded bare text in a span (`ng-scope`). */}
            <span>{`\n      ${article.favoritesCount}\n    `}</span>
          </FavoriteBtn>
          {'\n  '}
        </ArticleMeta>
        {'\n\n  '}
        <SrefLink to={`/article/${article.slug}`} className="preview-link">
          {'\n    '}
          <h1>{article.title}</h1>
          {'\n    '}
          <p>{article.description}</p>
          {'\n    '}
          <span>Read more...</span>
          {'\n    '}
          <ul className="tag-list">
            {'\n      '}
            {article.tagList.map((tag, i) => (
              <li key={i} className="tag-default tag-pill tag-outline">{`\n        ${tag}\n      `}</li>
            ))}
            {'\n    '}
          </ul>
          {'\n  '}
        </SrefLink>
        {'\n'}
      </div>
      {'\n'}
    </article-preview>
  );
}
