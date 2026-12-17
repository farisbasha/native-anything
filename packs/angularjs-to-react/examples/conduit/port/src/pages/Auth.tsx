import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { HttpError } from '../api';
import { Field } from '../components/Field';
import { SrefLink } from '../components/Link';
import { ListErrors } from '../components/ListErrors';
import { attemptAuth } from '../user';

/** One component for `app.login` and `app.register`, as `AuthCtrl` is (its title and type come from the state). */
export function Auth({ type }: { type: 'login' | 'register' }) {
  const title = type === 'login' ? 'Sign in' : 'Sign up';
  const navigate = useNavigate();
  // `$ctrl.formData` does not exist until the first keystroke; a key appears when its field is first typed in.
  const formData = useRef<Record<string, unknown> | undefined>(undefined);
  const set = (k: string) => (v: string | undefined) => {
    formData.current = { ...formData.current, [k]: v };
  };
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]> | undefined>(undefined);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    attemptAuth(type, formData.current as Record<string, unknown>).then(
      () => navigate('/'),
      (err) => {
        setBusy(false);
        setErrors(err instanceof HttpError ? err.data?.errors : undefined);
      },
    );
  };
  return (
    <div className="auth-page">
      {'\n  '}
      <div className="container page">
        {'\n    '}
        <div className="row">
          {'\n\n      '}
          <div className="col-md-6 offset-md-3 col-xs-12">
            {'\n        '}
            <h1 className="text-xs-center">{title}</h1>
            {'\n        '}
            <p className="text-xs-center">
              {'\n          '}
              <SrefLink to="/login" className={type === 'register' ? undefined : 'ng-hide'}>
                {'\n            Have an account?\n          '}
              </SrefLink>
              {'\n          '}
              <SrefLink to="/register" className={type === 'login' ? undefined : 'ng-hide'}>
                {'\n            Need an account?\n          '}
              </SrefLink>
              {'\n        '}
            </p>
            {'\n\n        '}
            <ListErrors errors={errors} />
            {'\n\n        '}
            <form onSubmit={submit}>
              {'\n          '}
              <fieldset disabled={busy}>
                {'\n\n            '}
                <fieldset className={type === 'register' ? 'form-group' : 'form-group ng-hide'}>
                  {'\n              '}
                  <Field type="text" className="form-control form-control-lg" placeholder="Username" onModel={set('username')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="email" className="form-control form-control-lg" placeholder="Email" onModel={set('email')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="password" className="form-control form-control-lg" placeholder="Password" onModel={set('password')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <button className="btn btn-lg btn-primary pull-xs-right" type="submit">
                  {title}
                </button>
                {'\n\n          '}
              </fieldset>
              {'\n        '}
            </form>
            {'\n      '}
          </div>
          {'\n\n    '}
        </div>
        {'\n  '}
      </div>
      {'\n'}
    </div>
  );
}
