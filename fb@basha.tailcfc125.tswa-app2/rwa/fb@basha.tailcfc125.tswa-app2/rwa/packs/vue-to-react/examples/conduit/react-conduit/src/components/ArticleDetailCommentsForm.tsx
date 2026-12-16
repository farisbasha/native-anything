import { type FormEvent, useState } from 'react';
import { useProfile } from '../hooks/useProfile';
import { type Comment, api } from '../services/api';
import { useUserStore } from '../store/user';
import AppLink from './AppLink';

export default function ArticleDetailCommentsForm({ articleSlug, onAdd }: { articleSlug: string; onAdd: (c: Comment) => void }) {
  const username = useUserStore((s) => s.user?.username ?? '');
  const { profile } = useProfile(username);
  const [comment, setComment] = useState('');
  if (!profile)
    return (
      <p>
        <AppLink name="login">{' Sign in '}</AppLink>
        {' or '}
        <AppLink name="register">{' sign up '}</AppLink>
        {' to add comments on this article. '}
      </p>
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await api.createComment(articleSlug, comment);
    onAdd(res.comment);
    setComment('');
  };
  return (
    <form className="card comment-form" onSubmit={submit}>
      <div className="card-block">
        <textarea className="form-control" aria-label="Write comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment..." rows={3} />
      </div>
      <div className="card-footer">
        <img className="comment-author-img" alt={profile.username} src={profile.image} />
        <button type="submit" className="btn btn-sm btn-primary" aria-label="Submit" disabled={comment === ''}>
          Post Comment
        </button>
      </div>
    </form>
  );
}
