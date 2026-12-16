import type { Comment } from '../api';
import { useAuth } from '../auth';
import { defaultImage, longDate, profilePath } from '../format';
import RouterLink from './RouterLink';

// features/article/components/article-comment. The trash icon shows for the comment's own author.
export default function ArticleComment({ comment, onDelete }: { comment: Comment; onDelete: () => void }) {
  const { user } = useAuth();
  return (
    <app-article-comment>
      <div className="card">
        <div className="card-block">
          <p className="card-text">{` ${comment.body} `}</p>
        </div>
        <div className="card-footer">
          <RouterLink className="comment-author" to={profilePath(comment.author.username)}>
            <img src={defaultImage(comment.author.image)} className="comment-author-img" />
          </RouterLink>
          {'   '}
          <RouterLink className="comment-author" to={profilePath(comment.author.username)}>
            {` ${comment.author.username} `}
          </RouterLink>
          <span className="date-posted">{` ${longDate(comment.createdAt)} `}</span>
          {user?.username === comment.author.username && (
            <span className="mod-options">
              <i className="ion-trash-a" onClick={onDelete} />
            </span>
          )}
        </div>
      </div>
    </app-article-comment>
  );
}
