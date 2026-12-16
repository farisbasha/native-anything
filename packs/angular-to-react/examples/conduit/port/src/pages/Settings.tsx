import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Errors, User } from '../api';
import { useAuth } from '../auth';
import ListErrors from '../components/ListErrors';
import { profilePath } from '../format';

// features/settings. Prefilled from the signed-in user; an empty password is not sent.
export default function Settings() {
  const { user, update, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    image: user?.image ?? '',
    username: user?.username ?? '',
    bio: user?.bio ?? '',
    email: user?.email ?? '',
    password: '',
  });
  const [errors, setErrors] = useState<Errors | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const payload: Partial<User> & { password?: string } = { ...form };
    if (!payload.password) delete payload.password;
    update(payload)
      .then((u) => navigate(profilePath(u.username)))
      .catch((err: Errors) => {
        setErrors(err);
        setSubmitting(false);
      });
  };

  return (
    <>
      <router-outlet />
      <app-settings-page>
        <div className="settings-page">
          <div className="container page">
            <div className="row">
              <div className="col-md-6 offset-md-3 col-xs-12">
                <h1 className="text-xs-center">Your Settings</h1>

                <ListErrors errors={errors} />

                <form noValidate onSubmit={submit}>
                  <fieldset disabled={submitting}>
                    <fieldset className="form-group">
                      <input className="form-control" type="text" placeholder="URL of profile picture" name="image" value={form.image} onChange={set('image')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <input className="form-control form-control-lg" type="text" placeholder="Username" name="username" value={form.username} onChange={set('username')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <textarea className="form-control form-control-lg" rows={8} placeholder="Short bio about you" name="bio" value={form.bio} onChange={set('bio')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <input className="form-control form-control-lg" type="email" placeholder="Email" name="email" value={form.email} onChange={set('email')} />
                    </fieldset>

                    <fieldset className="form-group">
                      <input className="form-control form-control-lg" type="password" placeholder="New Password" name="password" value={form.password} onChange={set('password')} />
                    </fieldset>

                    <button className="btn btn-lg btn-primary pull-xs-right" type="submit">
                      Update Settings
                    </button>
                  </fieldset>
                </form>

                <hr />

                <button type="button" className="btn btn-outline-danger" onClick={() => { logout(); navigate('/'); }}>
                  Or click here to logout.
                </button>
              </div>
            </div>
          </div>
        </div>
      </app-settings-page>
    </>
  );
}
