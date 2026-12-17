import { useState } from 'react';

import type { Comment as CommentData } from '../api';
import { longDate } from '../format';
import { userStore } from '../user';
import { SrefLink } from './Link';

/** `<comment data="..." delete-cb="...">`: body, author and date are one-time bindings (`::`). */
export function Comment({ data, onDelete }: { data: CommentData; onDelete: () => void }) {
  const [canModify] = useState(() => !!userStore.current && userStore.current.username === data.author.username);
  const to = `/@${data.author.username}`;
  return (
    <comment>
      <div className="card">
        {'\n  '}
        <div className="card-block">
          {'\n    '}
          <p className="card-text">{data.body}</p>
          {'\n  '}
        </div>
        {'\n  '}
        <div className="card-footer">
          {'\n    '}
          <SrefLink className="comment-author" to={to}>
            {'\n      '}
            <img src={data.author.image ?? undefined} className="comment-author-img" />
            {'\n    '}
          </SrefLink>
          {'\n    \u00a0\n    '}
          <SrefLink className="comment-author" to={to}>
            {data.author.username}
          </SrefLink>
          {'\n    '}
          <span className="date-posted">{longDate(data.createdAt)}</span>
          {'\n    '}
          <span className={canModify ? 'mod-options' : 'mod-options ng-hide'}>
            {'\n      '}
            <i className="ion-trash-a" onClick={onDelete} />
            {'\n    '}
          </span>
          {'\n  '}
        </div>
        {'\n'}
      </div>
      {'\n'}
    </comment>
  );
}
