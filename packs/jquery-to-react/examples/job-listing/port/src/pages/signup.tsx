import type { FormEvent } from 'react';

import { request, type User } from '../api';
import { Footer, PublicNav } from '../Chrome';
import { hydrate, StaticInput } from '../mount';

const value = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;

export function SignUp() {
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const firstName = value(form, 'first_name');
    const lastName = value(form, 'last_name');
    const userName = value(form, 'username');
    const password = value(form, 'password');
    // the same JSON text and key order as the original's JSON.stringify({ firstName, lastName, userName, is_admin, password })
    const newUserData = JSON.stringify({ firstName, lastName, userName, is_admin: false, password });
    if (!firstName || !lastName || !userName || !password) window.alert('All fields are required');
    else if (password.length < 6) window.alert('Password must be mininum of 6');
    else {
      // `$.ajax({ url: '/users?userName=x', method: 'GET', data: userName })` appends the data to the query: `&x`
      const found = await request<User[]>('GET', `/users?userName=${userName}&${userName}`);
      if (!found) return;
      if (found.length) {
        window.alert('Username already exist');
        return;
      }
      const created = await request<User>('POST', '/users', newUserData, true);
      if (!created) return;
      localStorage.setItem('jsonServerUser', JSON.stringify(created));
      window.location.href = 'dashboard.html';
    }
  };
  return (
    <>
      <PublicNav />
      <main>
        {'\n    '}
        <div className="form-wrapper" style={{ transform: 'translate(0, 40%)' }}>
          {'\n      '}
          <form id="signupForm" onSubmit={submit}>
            {'\n        '}
            <h3>{'\n          Sign Up\n        '}</h3>
            {'\n        '}
            <p>
              {'\n          '}
              <label htmlFor="first_name">First Name</label>
              {'\n          '}
              <StaticInput className="user-input" type="text" name="first_name" id="first_name" required />
              {'\n        '}
            </p>
            {'\n        '}
            <p>
              {'\n          '}
              <label htmlFor="last_name">Last Name</label>
              {'\n          '}
              <StaticInput className="user-input" type="text" name="last_name" id="last_name" required />
              {'\n        '}
            </p>
            {'\n        '}
            <p>
              {'\n          '}
              <label htmlFor="username">Username</label>
              {'\n          '}
              <StaticInput className="user-input" type="text" name="username" id="username" required />
              {'\n        '}
            </p>
            {'\n        '}
            <p>
              {'\n          '}
              <label htmlFor="password">Password</label>
              {'\n          '}
              <StaticInput className="user-input" type="password" name="password" id="password" required />
              {'\n        '}
            </p>
            {'\n        '}
            <p>
              {'\n          '}
              <StaticInput type="submit" value="Signup" />
              {'\n        '}
            </p>
            {'\n      '}
          </form>
          {'\n    '}
        </div>
        {'\n    '}
        {/* the sign-up page's footer sits inside <main>, unlike the other pages */}
        <Footer />
        {'\n  '}
      </main>
    </>
  );
}

if (typeof document !== 'undefined') hydrate(<SignUp />);
