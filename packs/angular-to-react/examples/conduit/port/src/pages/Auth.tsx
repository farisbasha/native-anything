import { type FormEvent, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Errors } from '../api';
import { useAuth } from '../auth';
import ListErrors from '../components/ListErrors';
import RouterLink from '../components/RouterLink';

// core/auth/auth.component: one component for /login and /register. The button stays disabled until every field has text.
export default function Auth() {
  const authType = useLocation().pathname.replace(/\/+$/, '').split('/').pop();
  const title = authType === 'login' ? 'Sign in' : 'Sign up';
  const isRegister = authType === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Errors>({ errors: {} });
  const [submitting, setSubmitting] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const valid = email !== '' && password !== '' && (!isRegister || username !== '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // same check and message as the API: a malformed address never leaves the browser
    if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/.test(email)) {
      setErrors({ errors: { email: 'is invalid' } });
      return;
    }
    setSubmitting(true);
    setErrors({ errors: {} });
    (isRegister ? register({ username, email, password }) : login({ email, password }))
      .then(() => navigate('/'))
      .catch((err: Errors) => {
        setErrors(err);
        setSubmitting(false);
      });
  };

  return (
    <>
      <router-outlet />
      <app-auth-page>
        <div className="auth-page">
          <div className="container page">
            <div className="row">
              <div className="col-md-6 offset-md-3 col-xs-12">
                <h1 className="text-xs-center">{title}</h1>
                <p className="text-xs-center">
                  {isRegister && <RouterLink to="/login">Have an account?</RouterLink>}
                  {authType === 'login' && <RouterLink to="/register">Need an account?</RouterLink>}
                </p>
                <ListErrors errors={errors} />
                <form noValidate onSubmit={submit}>
                  <fieldset disabled={submitting}>
                    <fieldset className="form-group">
                      {isRegister && (
                        <input
                          name="username"
                          placeholder="Username"
                          className="form-control form-control-lg"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                        />
                      )}
                    </fieldset>
                    <fieldset className="form-group">
                      <input
                        name="email"
                        placeholder="Email"
                        className="form-control form-control-lg"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </fieldset>
                    <fieldset className="form-group">
                      <input
                        name="password"
                        placeholder="Password"
                        className="form-control form-control-lg"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </fieldset>
                    <button className="btn btn-lg btn-primary pull-xs-right" disabled={!valid} type="submit">
                      {` ${title} `}
                    </button>
                  </fieldset>
                </form>
              </div>
            </div>
          </div>
        </div>
      </app-auth-page>
    </>
  );
}
