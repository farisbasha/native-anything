import { type KeyboardEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, type Errors } from '../api';
import { useAuth } from '../auth';
import ListErrors from '../components/ListErrors';

// features/article/pages/editor. Routes "editor" (new) and "editor/:slug" (edit, own articles only).
export default function Editor() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '', body: '' });
  const [tagList, setTagList] = useState<string[]>([]);
  const [tagField, setTagField] = useState('');
  const [errors, setErrors] = useState<Errors | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let live = true;
    api.getArticle(slug).then((article) => {
      if (!live) return;
      if (user?.username === article.author.username) {
        setTagList(article.tagList);
        setForm({ title: article.title, description: article.description, body: article.body });
      } else navigate('/');
    });
    return () => {
      live = false;
    };
  }, [slug, user, navigate]);

  const addTag = (): string[] => {
    const tag = tagField;
    let next = tagList;
    if (tag.trim() !== '' && tagList.indexOf(tag) < 0) next = [...tagList, tag];
    setTagList(next);
    setTagField('');
    return next;
  };
  const removeTag = (tag: string) => setTagList((l) => l.filter((t) => t !== tag));

  const submit = () => {
    setSubmitting(true);
    const tags = addTag();
    const data = { ...form, tagList: tags };
    (slug ? api.updateArticle({ ...data, slug }) : api.createArticle(data))
      .then((a) => navigate(`/article/${a.slug}`))
      .catch((err: Errors) => {
        setErrors(err);
        setSubmitting(false);
      });
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <router-outlet />
      <app-editor-page>
        <div className="editor-page">
          <div className="container page">
            <div className="row">
              <div className="col-md-10 offset-md-1 col-xs-12">
                <ListErrors errors={errors} />

                <form>
                  <fieldset disabled={submitting}>
                    <fieldset className="form-group">
                      <input className="form-control form-control-lg" name="title" type="text" placeholder="Article Title" value={form.title} onChange={set('title')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <input className="form-control" name="description" type="text" placeholder="What's this article about?" value={form.description} onChange={set('description')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <textarea className="form-control" name="body" rows={8} placeholder="Write your article (in markdown)" value={form.body} onChange={set('body')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <input
                        className="form-control"
                        type="text"
                        placeholder="Enter tags"
                        value={tagField}
                        onChange={(e) => setTagField(e.target.value)}
                        onKeyUp={(e: KeyboardEvent) => e.key === 'Enter' && addTag()}
                      />
                      <div className="tag-list">
                        {tagList.map((tag) => (
                          <span className="tag-default tag-pill" key={tag}>
                            <i className="ion-close-round" onClick={() => removeTag(tag)} />
                            {` ${tag} `}
                          </span>
                        ))}
                      </div>
                    </fieldset>

                    <button className="btn btn-lg pull-xs-right btn-primary" type="button" onClick={submit}>
                      {' Publish Article '}
                    </button>
                  </fieldset>
                </form>
              </div>
            </div>
          </div>
        </div>
      </app-editor-page>
    </>
  );
}
