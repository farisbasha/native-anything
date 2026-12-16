import { type FormEvent, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AppLink from '../components/AppLink';
import { FetchError, api } from '../services/api';
import { isAuthorized, useUserStore } from '../store/user';

export default function Register() {
  if (isAuthorized()) return <Navigate to="/" replace />;
  return <RegisterForm />;
}

function RegisterForm() {
  const navigate = useNavigate();
  const updateUser = useUserStore((s) => s.updateUser);
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function register(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!formRef.current?.checkValidity()) return;
    try {
      const result = await api.register(form);
      updateUser(result.user);
      navigate('/');
    } catch (error) {
      if (error instanceof FetchError) setErrors(error.errors ?? {});
    }
  }

  return (
    <div className="auth-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Sign up</h1>
            <p className="text-xs-center">
              <AppLink name="login">Have an account?</AppLink>
            </p>
            <ul className="error-messages">
              {Object.entries(errors).map(([field, error]) => (
                <li key={field}>
                  {field} {error ? error[0] : ''}
                </li>
              ))}
            </ul>
            <form ref={formRef} aria-label="Registration form" onSubmit={register}>
              <fieldset className="form-group">
                <input type="text" className="form-control form-control-lg" aria-label="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required placeholder="Your Name" />
              </fieldset>
              <fieldset className="form-group">
                <input type="email" className="form-control form-control-lg" aria-label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="Email" />
              </fieldset>
              <fieldset className="form-group">
                <input type="password" className="form-control form-control-lg" aria-label="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} placeholder="Password" />
              </fieldset>
              <button type="submit" className="btn btn-lg btn-primary pull-xs-right" disabled={!(form.email && form.username && form.password)}>
                Sign up
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
