import type { Comment } from '../services/api';
import AppLink from './AppLink';

export default function ArticleDetailComment({ comment, username, onRemove }: { comment: Comment; username?: string; onRemove: () => void }) {
  const showRemove = username !== undefined && username === comment.author.username;
  return (
    <div className="card">
      <div className="card-block">
        <p className="card-text">{comment.body}</p>
      </div>
      <div className="card-footer">
        <AppLink className="comment-author" name="profile" params={{ username: comment.author.username }}>
          <img className="comment-author-img" alt={comment.author.username} src={comment.author.image} />
        </AppLink>
        {' '}
        &nbsp;
        {' '}
        <AppLink className="comment-author" name="profile" params={{ username: comment.author.username }}>
          {comment.author.username}
        </AppLink>
        <span className="date-posted">{new Date(comment.createdAt).toLocaleDateString('en-US')}</span>
        <span className="mod-options">
          {showRemove && (
            <i
              className="ion-trash-a"
              role="button"
              aria-label="Delete comment"
              tabIndex={0}
              onClick={onRemove}
              onKeyDown={(e) => e.key === 'Enter' && onRemove()}
            />
          )}
        </span>
      </div>
    </div>
  );
}
