import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';

import { type Article, Articles, HttpError } from '../api';
import { ListErrors } from '../components/ListErrors';
import { modelValue } from '../format';

type Draft = { slug?: string; title: string; description: string; body: string; tagList: (string | undefined)[] };

export function Editor() {
  const loaded = useLoaderData() as Article | null;
  const navigate = useNavigate();
  const [article, setArticle] = useState<Draft>(() =>
    loaded
      ? { slug: loaded.slug, title: loaded.title, description: loaded.description, body: loaded.body, tagList: [...loaded.tagList] }
      : { title: '', description: '', body: '', tagList: [] },
  );
  // what is shown in each field; the article holds what `ng-model` would write (trimmed)
  const [shown, setShown] = useState({ title: article.title, description: article.description, body: article.body });
  const [tagShown, setTagShown] = useState('');
  const [tagField, setTagField] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]> | undefined>(undefined);
  const edit = (k: 'title' | 'description' | 'body') => (raw: string) => {
    setShown((s) => ({ ...s, [k]: raw }));
    setArticle((a) => ({ ...a, [k]: modelValue('text', raw) ?? '' }));
  };
  // `ng-keyup="$event.keyCode == 13 && $ctrl.addTag()"`: on key up, not on submit (forms.04). A tag already in the list leaves
  // the field as it is; an empty field adds an empty tag once, as the original does.
  const addTag = () => {
    if (!article.tagList.includes(tagField)) {
      setArticle((a) => ({ ...a, tagList: [...a.tagList, tagField] }));
      setTagField('');
      setTagShown('');
    }
  };
  const removeTag = (t: string | undefined) => setArticle((a) => ({ ...a, tagList: a.tagList.filter((x) => x !== t) }));
  const submit = () => {
    setBusy(true);
    Articles.save(article as Partial<Article>).then(
      (saved) => navigate(`/article/${saved.slug}`),
      (err) => {
        setBusy(false);
        setErrors(err instanceof HttpError ? err.data?.errors : undefined);
      },
    );
  };
  return (
    <div className="editor-page">
      {'\n  '}
      <div className="container page">
        {'\n    '}
        <div className="row">
          {'\n      '}
          <div className="col-md-10 offset-md-1 col-xs-12">
            {'\n\n        '}
            <ListErrors errors={errors} />
            {'\n\n        '}
            {/* no ng-submit and no action: AngularJS cancels a submit of this form */}
            <form onSubmit={(e) => e.preventDefault()}>
              {'\n          '}
              <fieldset disabled={busy}>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <input className="form-control form-control-lg" type="text" placeholder="Article Title" value={shown.title} onChange={(e) => edit('title')(e.target.value)} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <input className="form-control" type="text" placeholder="What's this article about?" value={shown.description} onChange={(e) => edit('description')(e.target.value)} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <textarea className="form-control" rows={8} placeholder="Write your article (in markdown)" value={shown.body} onChange={(e) => edit('body')(e.target.value)} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <input
                    className="form-control"
                    type="text"
                    placeholder="Enter tags"
                    value={tagShown}
                    onChange={(e) => {
                      setTagShown(e.target.value);
                      setTagField(modelValue('text', e.target.value));
                    }}
                    onKeyUp={(e) => {
                      if (e.keyCode === 13) addTag();
                    }}
                  />
                  {'\n              '}
                  <div className="tag-list">
                    {'\n                '}
                    {article.tagList.map((tag, i) => (
                      <span key={`${tag}-${i}`} className="tag-default tag-pill">
                        {'\n                  '}
                        <i className="ion-close-round" onClick={() => removeTag(tag)} />
                        {`\n                  ${tag ?? ''}\n                `}
                      </span>
                    ))}
                    {'\n              '}
                  </div>
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <button className="btn btn-lg pull-xs-right btn-primary" type="button" onClick={submit}>
                  {'\n              Publish Article\n            '}
                </button>
                {'\n\n          '}
              </fieldset>
              {'\n        '}
            </form>
            {'\n\n      '}
          </div>
          {'\n    '}
        </div>
        {'\n  '}
      </div>
      {'\n'}
    </div>
  );
}
