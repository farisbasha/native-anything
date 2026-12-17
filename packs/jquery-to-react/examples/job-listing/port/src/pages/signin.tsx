import type { FormEvent } from 'react';

import { request, type User } from '../api';
import { Footer, PublicNav } from '../Chrome';
import { mount } from '../mount';

const value = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;

function SignIn() {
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
        <div className="form-wrapper" style={{ transform: 'translate(0, 60%)' }}>
          <form id="signinForm" onSubmit={submit}>
            <h3>Sign In</h3>
            <p>
              <label htmlFor="username">Username</label>{' '}
              <input className="user-input" type="text" name="username" id="username" required />
            </p>
            <p>
              <label htmlFor="password">Password</label>{' '}
              <input className="user-input" type="password" name="password" id="password" required />
            </p>
            <p>
              <input type="submit" value="Signin" />
            </p>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}

mount(<SignIn />);
