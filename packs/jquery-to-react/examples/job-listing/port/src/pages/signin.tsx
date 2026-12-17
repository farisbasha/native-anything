import type { FormEvent } from 'react';

import { request, type User } from '../api';
import { Footer, PublicNav } from '../Chrome';
import { hydrate, StaticInput } from '../mount';

const value = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;

export function SignIn() {
  // The original reads the fields when the form is sent ($('#username').val()): uncontrolled inputs read at submit do the same.
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const userName = value(e.currentTarget, 'username');
    const password = value(e.currentTarget, 'password');
    const users = await request<User[]>('GET', '/users');
    if (!users) return;
    const found = users.find((u) => u.userName === userName && u.password === password);
    if (found?.is_admin) {
      localStorage.setItem('jsonServerUser', JSON.stringify(found));
      window.location.href = 'dashboard.html';
    } else {
      window.alert('You are unauthorized to proceed');
    }
  };
  return (
    <>
      <PublicNav />
      <main>
        {'\n      '}
        <div className="form-wrapper" style={{ transform: 'translate(0, 60%)' }}>
          {'\n        '}
          <form id="signinForm" onSubmit={submit}>
            {'\n          '}
            <h3>{'\n            Sign In\n          '}</h3>
            {'\n          '}
            <p>
              {'\n            '}
              <label htmlFor="username">Username</label>
              {'\n            '}
              <StaticInput className="user-input" type="text" name="username" id="username" required />
              {'\n          '}
            </p>
            {'\n          '}
            <p>
              {'\n            '}
              <label htmlFor="password">Password</label>
              {'\n            '}
              <StaticInput className="user-input" type="password" name="password" id="password" required />
              {'\n          '}
            </p>
            {'\n          '}
            <p>
              {'\n            '}
              <StaticInput type="submit" value="Signin" />
              {'\n          '}
            </p>
            {'\n        '}
          </form>
          {'\n      '}
        </div>
        {'\n    '}
      </main>
      <Footer />
    </>
  );
}

if (typeof document !== 'undefined') hydrate(<SignIn />);
