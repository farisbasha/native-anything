import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Comment, api } from '../services/api';
import { useUserStore } from '../store/user';
import ArticleDetailComment from './ArticleDetailComment';
import ArticleDetailCommentsForm from './ArticleDetailCommentsForm';

export default function ArticleDetailComments() {
  const { slug = '' } = useParams();
  const username = useUserStore((s) => s.user?.username);
  const [comments, setComments] = useState<Comment[] | null>(null);
  useEffect(() => {
    api.getComments(slug).then((r) => setComments(r.comments));
  }, [slug]);
  if (comments === null) return <div className="container page">Comments are downloading...</div>;
  return (
    <>
      <ArticleDetailCommentsForm articleSlug={slug} onAdd={(c) => setComments([c, ...comments])} />
      {comments.map((c) => (
        <ArticleDetailComment
          key={c.id}
          comment={c}
          username={username}
          onRemove={async () => {
            await api.deleteComment(slug, c.id);
            setComments(comments.filter((x) => x.id !== c.id));
          }}
        />
      ))}
    </>
  );
}
