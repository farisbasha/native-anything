import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type ApiError, api, type Article as ArticleModel, type Comment, type Errors, type Profile } from '../api';
import { useAuth } from '../auth';
import ArticleComment from '../components/ArticleComment';
import ArticleMeta from '../components/ArticleMeta';
import FavoriteButton from '../components/FavoriteButton';
import FollowButton from '../components/FollowButton';
import ListErrors from '../components/ListErrors';
import Markdown from '../components/Markdown';
import RouterLink from '../components/RouterLink';
import { defaultImage } from '../format';

// features/article/pages/article. The banner and the actions row show the same buttons (the sample repeats them).
export default function Article() {
  const { slug = '' } = useParams();
  const { state, user } = useAuth();
  const navigate = useNavigate();
  const [article, setArticle] = useState<ArticleModel | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [errors, setErrors] = useState<Errors | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [commentErrors, setCommentErrors] = useState<Errors | null>(null);
  const [deleteErrors, setDeleteErrors] = useState<Errors | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // the sample loads the article and its comments together and shows both at once
  useEffect(() => {
    let live = true;
    Promise.all([api.getArticle(slug), api.getComments(slug)])
      .then(([a, c]) => {
        if (!live) return;
        setArticle(a);
        setComments(c);
      })
      .catch((err: ApiError) => live && setErrors(err.errors ? err : { errors: { error: ['Failed to load article'] } }));
    return () => {
      live = false;
    };
  }, [slug]);

  const isAuthenticated = state === 'authenticated';
  const canModify = !!article && user?.username === article.author.username;

  const onToggleFavorite = (favorited: boolean) =>
    setArticle((a) => a && { ...a, favorited, favoritesCount: favorited ? a.favoritesCount + 1 : a.favoritesCount - 1 });
  const toggleFollowing = (profile: Profile) =>
    setArticle((a) => a && { ...a, author: { ...a.author, following: profile.following } });

  const deleteArticle = () => {
    if (!article) return;
    setDeleting(true);
    api.deleteArticle(article.slug).then(() => navigate('/'));
  };

  const addComment = (e: FormEvent) => {
    e.preventDefault();
    if (!article) return;
    setSubmitting(true);
    setCommentErrors(null);
    api
      .addComment(article.slug, commentBody)
      .then((c) => {
        setComments((list) => [c, ...list]);
        setCommentBody('');
        setSubmitting(false);
      })
      .catch((err: Errors) => {
        setSubmitting(false);
        setCommentErrors(err);
      });
  };

  const deleteComment = (c: Comment) => {
    if (!article) return;
    setDeleteErrors(null);
    api
      .deleteComment(c.id, article.slug)
      .then(() => setComments((list) => list.filter((x) => x !== c)))
      .catch((err: Errors) => setDeleteErrors(err));
  };

  const actions = (a: ArticleModel) =>
    canModify ? (
      <span>
        <RouterLink className="btn btn-sm btn-outline-secondary" to={`/editor/${a.slug}`}>
          <i className="ion-edit" />
          {' Edit Article '}
        </RouterLink>

        <button type="button" className={`btn btn-sm btn-outline-danger${deleting ? ' disabled' : ''}`} onClick={deleteArticle}>
          <i className="ion-trash-a" />
          {' Delete Article '}
        </button>
      </span>
    ) : (
      <span>
        <FollowButton profile={a.author} onToggle={toggleFollowing} />

        <FavoriteButton article={a} onToggle={onToggleFavorite}>
          {` ${a.favorited ? 'Unfavorite' : 'Favorite'} Article `}
          <span className="counter">{`(${a.favoritesCount})`}</span>
        </FavoriteButton>
      </span>
    );

  return (
    <>
      <router-outlet />
      <app-article-page>
        <div className="article-page">
          {errors && (
            <div className="container">
              <div className="row">
                <div className="col-md-12">
                  <ListErrors errors={errors} />
                </div>
              </div>
            </div>
          )}
          {article && (
            <>
              <div className="banner">
                <div className="container">
                  <h1>{article.title}</h1>

                  <ArticleMeta article={article}>{actions(article)}</ArticleMeta>
                </div>
              </div>

              <div className="container page">
                <div className="row article-content">
                  <div className="col-md-12">
                    <Markdown content={article.body} />

                    <ul className="tag-list">
                      {article.tagList.map((tag) => (
                        <li className="tag-default tag-pill tag-outline" key={tag}>
                          {` ${tag} `}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <hr />

                <div className="article-actions">
                  <ArticleMeta article={article}>{actions(article)}</ArticleMeta>
                </div>

                <div className="row">
                  <div className="col-xs-12 col-md-8 offset-md-2">
                    {isAuthenticated && (
                      <div>
                        <ListErrors errors={commentErrors} />
                        <form className="card comment-form" onSubmit={addComment}>
                          <fieldset disabled={submitting}>
                            <div className="card-block">
                              <textarea
                                className="form-control"
                                placeholder="Write a comment..."
                                rows={3}
                                value={commentBody}
                                onChange={(e) => setCommentBody(e.target.value)}
                              />
                            </div>
                            <div className="card-footer">
                              <img src={defaultImage(user?.image)} className="comment-author-img" />
                              <button className="btn btn-sm btn-primary" type="submit">
                                Post Comment
                              </button>
                            </div>
                          </fieldset>
                        </form>
                      </div>
                    )}

                    {!isAuthenticated && (
                      <div>
                        <RouterLink to="/login">Sign in</RouterLink>
                        {' or '}
                        <RouterLink to="/register">sign up</RouterLink>
                        {' to add comments on this article. '}
                      </div>
                    )}

                    <ListErrors errors={deleteErrors} />

                    {comments.map((c) => (
                      <ArticleComment key={c.id} comment={c} onDelete={() => deleteComment(c)} />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </app-article-page>
    </>
  );
}
