import { useState } from 'react';
import { useNavigate } from 'react-router';

import { type Article, Articles } from '../api';
import { userStore } from '../user';
import { ArticleMeta } from './ArticleMeta';
import { FavoriteBtn, FollowBtn } from './Buttons';
import { SrefLink } from './Link';

/** `<article-actions article="...">`. `canModify` is read once, when the component is made, as the original's constructor does. */
export function ArticleActions({ article, onChange }: { article: Article; onChange: (a: Article) => void }) {
  const [canModify] = useState(() => !!userStore.current && userStore.current.username === article.author.username);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const deleteArticle = () => {
    setDeleting(true);
    Articles.destroy(article.slug).then(
      () => navigate('/'),
      () => navigate('/'),
    );
  };
  return (
    <article-actions>
      <ArticleMeta article={article}>
        {'\n\n  '}
        <span className={canModify ? undefined : 'ng-hide'}>
          {'\n    '}
          <SrefLink className="btn btn-sm btn-outline-secondary" to={`/editor/${article.slug}`}>
            {'\n      '}
            <i className="ion-edit" />
            {' Edit Article\n    '}
          </SrefLink>
          {'\n\n    '}
          <button className={deleting ? 'btn btn-sm btn-outline-danger disabled' : 'btn btn-sm btn-outline-danger'} onClick={deleteArticle}>
            {'\n      '}
            <i className="ion-trash-a" />
            {' Delete Article\n    '}
          </button>
          {'\n  '}
        </span>
        {'\n\n  '}
        <span className={canModify ? 'ng-hide' : undefined}>
          {'\n    '}
          <FollowBtn user={article.author} onChange={(author) => onChange({ ...article, author })} />
          {'\n    '}
          <FavoriteBtn article={article} onChange={onChange}>
            <span>{`\n      ${article.favorited ? 'Unfavorite' : 'Favorite'} Article `}</span>
            <span className="counter">{`(${article.favoritesCount})`}</span>
            {'\n    '}
          </FavoriteBtn>
          {'\n  '}
        </span>
        {'\n\n'}
      </ArticleMeta>
      {'\n'}
    </article-actions>
  );
}
