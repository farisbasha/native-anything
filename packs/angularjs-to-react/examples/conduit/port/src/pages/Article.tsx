import { useEffect, useState } from 'react';
import { useLoaderData } from 'react-router';

import { type Article as ArticleData, type Comment as CommentData, Comments } from '../api';
import { ArticleActions } from '../components/ArticleActions';
import { Comment } from '../components/Comment';
import { authedStyle, SrefLink } from '../components/Link';
import { ListErrors } from '../components/ListErrors';
import { markdown } from '../format';
import { useCurrentUser, userStore } from '../user';

export function Article() {
  const loaded = useLoaderData() as ArticleData;
  const user = useCurrentUser();
  // The two <article-actions> share one article object in the original (`=` binding): one state here (components.03).
  const [article, setArticle] = useState(loaded);
  const [body] = useState(() => markdown(loaded.body));
  const [currentUser] = useState(() => userStore.current);
  const [comments, setComments] = useState<CommentData[] | undefined>(undefined);
  const [form, setForm] = useState({ isSubmitting: false, body: '' });
  useEffect(() => {
    document.title = `${loaded.title} \u2014 Conduit`;
    Comments.getAll(loaded.slug).then(setComments);
  }, [loaded]);
  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    setForm((f) => ({ ...f, isSubmitting: true }));
    Comments.add(article.slug, form.body).then(
      (c) => {
        setComments((list) => [c, ...(list ?? [])]);
        setForm({ isSubmitting: false, body: '' });
      },
      () => setForm((f) => ({ ...f, isSubmitting: false })),
    );
  };
  const deleteComment = (id: number, index: number) =>
    Comments.destroy(id, article.slug).then(() => setComments((list) => (list ?? []).filter((_, i) => i !== index)));
  return (
    <div className="article-page">
      {'\n\n  '}
      <div className="banner">
        {'\n    '}
        <div className="container">
          {'\n\n      '}
          <h1>{loaded.title}</h1>
          {'\n\n      '}
          <div className="article-meta">
            {'\n        '}
            <ArticleActions article={article} onChange={setArticle} />
            {'\n      '}
          </div>
          {'\n\n    '}
        </div>
        {'\n  '}
      </div>
      {'\n\n\n\n  '}
      <div className="container page">
        {'\n\n    '}
        <div className="row article-content">
          {'\n      '}
          <div className="col-xs-12">
            {'\n\n        '}
            <div dangerouslySetInnerHTML={{ __html: body }} />
            {'\n\n        '}
            <ul className="tag-list">
              {'\n          '}
              {loaded.tagList.map((tag, i) => (
                <li key={i} className="tag-default tag-pill tag-outline">{`\n            ${tag}\n          `}</li>
              ))}
              {'\n        '}
            </ul>
            {'\n\n      '}
          </div>
          {'\n    '}
        </div>
        {'\n\n    '}
        <hr />
        {'\n\n    '}
        <div className="article-actions">
          {'\n\n      '}
          {'\n      '}
          <ArticleActions article={article} onChange={setArticle} />
          {'\n\n    '}
        </div>
        {'\n\n    '}
        {'\n    '}
        <div className="row">
          {'\n      '}
          <div className="col-xs-12 col-md-8 offset-md-2">
            {'\n\n        '}
            <div style={authedStyle(!!user, true)}>
              {'\n          '}
              {/* `<list-errors from="...">` in the original: the attribute is not the binding's name, so the list never shows. */}
              <ListErrors />
              {'\n          '}
              <form className="card comment-form" onSubmit={addComment}>
                {'\n            '}
                <fieldset disabled={form.isSubmitting}>
                  {'\n              '}
                  <div className="card-block">
                    {'\n                '}
                    <textarea
                      className="form-control"
                      placeholder="Write a comment..."
                      rows={3}
                      value={form.body}
                      onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                    />
                    {'\n              '}
                  </div>
                  {'\n              '}
                  <div className="card-footer">
                    {'\n                '}
                    <img src={currentUser?.image ?? undefined} className="comment-author-img" />
                    {'\n                '}
                    <button className="btn btn-sm btn-primary" type="submit">
                      {'\n                 Post Comment\n                '}
                    </button>
                    {'\n              '}
                  </div>
                  {'\n            '}
                </fieldset>
                {'\n          '}
              </form>
              {'\n        '}
            </div>
            {'\n\n        '}
            <div style={authedStyle(!!user, false)}>
              {'\n          '}
              <SrefLink to="/login">Sign in</SrefLink> or <SrefLink to="/register">sign up</SrefLink>
              {' to add comments on this article.\n        '}
            </div>
            {'\n\n        '}
            {(comments ?? []).map((c, i) => (
              <Comment key={c.id} data={c} onDelete={() => deleteComment(c.id, i)} />
            ))}
            {'\n\n      '}
          </div>
          {'\n    '}
        </div>
        {'\n\n  '}
      </div>
      {'\n\n'}
    </div>
  );
}
