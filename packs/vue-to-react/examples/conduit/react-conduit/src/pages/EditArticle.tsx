import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';

export default function EditArticle() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const [form, setForm] = useState({ title: '', description: '', body: '', tagList: [] as string[] });
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    if (!slug) return;
    api.getArticle(slug).then(({ article }) =>
      setForm({ title: article.title, description: article.description, body: article.body, tagList: article.tagList }),
    );
  }, [slug]);

  const addTag = () => {
    setForm((f) => ({ ...f, tagList: [...f.tagList, newTag.trim()] }));
    setNewTag('');
  };
  const removeTag = (tag: string) => setForm((f) => ({ ...f, tagList: f.tagList.filter((t) => t !== tag) }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { article } = slug ? await api.updateArticle(slug, form) : await api.createArticle(form);
    navigate(`/article/${article.slug}`);
  }

  return (
    <div className="editor-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-10 offset-md-1 col-xs-12">
            <form onSubmit={onSubmit}>
              <fieldset className="form-group">
                <input type="text" className="form-control form-control-lg" aria-label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Article Title" />
              </fieldset>
              <fieldset className="form-group">
                <input type="text" className="form-control form-control-lg" aria-label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What's this article about?" />
              </fieldset>
              <fieldset className="form-group">
                <textarea className="form-control" aria-label="Body" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write your article (in markdown)" rows={8} />
              </fieldset>
              <fieldset className="form-group">
                <input
                  type="text"
                  className="form-control"
                  aria-label="Tags"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="Enter tags"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
                <div className="tag-list">
                  {form.tagList.map((tag) => (
                    <span key={tag} className="tag-default tag-pill">
                      <i className="ion-close-round" role="button" aria-label={`Delete tag: ${tag}`} tabIndex={0} onClick={() => removeTag(tag)} onKeyDown={(e) => e.key === 'Enter' && removeTag(tag)} /> {tag}
                    </span>
                  ))}
                </div>
              </fieldset>
              <button type="submit" className="btn btn-lg pull-xs-right btn-primary" disabled={!(form.title && form.description && form.body)}>
                Publish Article
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
