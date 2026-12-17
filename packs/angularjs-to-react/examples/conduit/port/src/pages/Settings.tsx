import { useRef, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';

import { HttpError } from '../api';
import { Field } from '../components/Field';
import { ListErrors } from '../components/ListErrors';
import { modelValue } from '../format';
import { logout, updateUser, userStore } from '../user';

export function Settings() {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  // `SettingsCtrl`: the form starts from the signed-in user (the route's loader guarantees there is one).
  const [start] = useState(() => {
    const u = userStore.current;
    return { email: u?.email, bio: u?.bio, image: u?.image, username: u?.username };
  });
  const formData = useRef<Record<string, unknown>>({ ...start });
  const set = (k: string) => (v: string | undefined) => {
    formData.current = { ...formData.current, [k]: v };
  };
  const [bio, setBio] = useState(start.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]> | undefined>(undefined);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    updateUser(formData.current).then(
      (user) => navigate(`/@${user.username}`),
      (err) => {
        setBusy(false);
        setErrors(err instanceof HttpError ? err.data?.errors : undefined);
      },
    );
  };
  return (
    <div className="settings-page">
      {'\n  '}
      <div className="container page">
        {'\n    '}
        <div className="row">
          {'\n      '}
          <div className="col-md-6 offset-md-3 col-xs-12">
            {'\n\n        '}
            <h1 className="text-xs-center">Your Settings</h1>
            {'\n\n        '}
            <ListErrors errors={errors} />
            {'\n\n        '}
            <form onSubmit={submit}>
              {'\n          '}
              <fieldset disabled={busy}>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="text" className="form-control" placeholder="URL of profile picture" initial={start.image} onModel={set('image')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="text" className="form-control form-control-lg" placeholder="Username" initial={start.username} onModel={set('username')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  {/* a textarea's `ng-model` is a text input: trimmed */}
                  <textarea
                    className="form-control form-control-lg"
                    rows={8}
                    placeholder="Short bio about you"
                    value={bio}
                    onChange={(e) => {
                      setBio(e.target.value);
                      set('bio')(modelValue('text', e.target.value));
                    }}
                  />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="email" className="form-control form-control-lg" placeholder="Email" initial={start.email} onModel={set('email')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <fieldset className="form-group">
                  {'\n              '}
                  <Field type="password" className="form-control form-control-lg" placeholder="New Password" onModel={set('password')} />
                  {'\n            '}
                </fieldset>
                {'\n\n            '}
                <button className="btn btn-lg btn-primary pull-xs-right" type="submit">
                  {'\n              Update Settings\n            '}
                </button>
                {'\n\n          '}
              </fieldset>
              {'\n        '}
            </form>
            {'\n\n        '}
            {'\n        '}
            <hr />
            {'\n\n        '}
            <button
              className="btn btn-outline-danger"
              onClick={() => {
                // `User.logout()` then `$state.go($state.$current, null, { reload: true })`: the guard sends the visitor home.
                logout();
                revalidator.revalidate();
              }}
            >
              {'\n          Or click here to logout.\n        '}
            </button>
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
