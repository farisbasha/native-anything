import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FetchError, api } from '../services/api';
import { useUserStore } from '../store/user';

interface Form {
  image?: string | null;
  username?: string;
  bio?: string | null;
  email?: string;
  password?: string;
}

export default function Settings() {
  const navigate = useNavigate();
  const user = useUserStore((s) => s.user);
  const isAuthorized = useUserStore((s) => s.isAuthorized);
  const updateUser = useUserStore((s) => s.updateUser);
  const [form, setForm] = useState<Form>({});
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  // onMounted: redirect when signed out, otherwise seed the form from the store.
  useEffect(() => {
    if (!isAuthorized) {
      navigate('/login');
      return;
    }
    setForm({ image: user?.image, username: user?.username, bio: user?.bio, email: user?.email });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isButtonDisabled =
    form.image === user?.image && form.username === user?.username && form.bio === user?.bio && form.email === user?.email && !form.password;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    try {
      const filtered = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== null));
      const res = await api.updateUser(filtered);
      updateUser(res.user);
      navigate(`/profile/${encodeURIComponent(res.user.username)}`);
    } catch (error) {
      if (error instanceof FetchError) setErrors(error.errors ?? {});
    }
  }

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="settings-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Your Settings</h1>
            <ul className="error-messages">
              {Object.entries(errors).map(([field, error]) => (
                <li key={field}>
                  {field} {error ? error[0] : ''}
                </li>
              ))}
            </ul>
            <form onSubmit={onSubmit}>
              <fieldset>
                <fieldset className="form-group">
                  <input type="text" className="form-control" aria-label="Avatar picture url" value={form.image ?? ''} onChange={set('image')} placeholder="URL of profile picture" />
                </fieldset>
                <fieldset className="form-group">
                  <input type="text" className="form-control form-control-lg" aria-label="Username" value={form.username ?? ''} onChange={set('username')} placeholder="Your name" />
                </fieldset>
                <fieldset className="form-group">
                  <textarea className="form-control form-control-lg" aria-label="Bio" value={form.bio ?? ''} onChange={set('bio')} placeholder="Short bio about you" rows={8} />
                </fieldset>
                <fieldset className="form-group">
                  <input type="email" className="form-control form-control-lg" aria-label="Email" value={form.email ?? ''} onChange={set('email')} placeholder="Email" />
                </fieldset>
                <fieldset className="form-group">
                  <input type="password" className="form-control form-control-lg" aria-label="New password" value={form.password ?? ''} onChange={set('password')} placeholder="New password" />
                </fieldset>
                <button type="submit" className="btn btn-lg btn-primary pull-xs-right" disabled={isButtonDisabled}>
                  Update Settings
                </button>
              </fieldset>
            </form>
            <hr />
            <button
              className="btn btn-outline-danger"
              aria-label="Logout"
              onClick={() => {
                updateUser(null);
                navigate('/');
              }}
            >
              Or click here to logout.
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
