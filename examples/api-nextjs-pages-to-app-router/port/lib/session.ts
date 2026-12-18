import { cookies, headers } from 'next/headers';
import { getServerSession } from 'next-auth/next';

import { getAuthOptions } from './nextAuth';
import { addResponseCookies } from './route';

// The Pages Router called `getServerSession(req, res, options)`, which also wrote the refreshed session cookie on `res` (a
// new expiry on every call). NextAuth's App Router form `getServerSession(options)` drops that cookie, so this helper gives it
// a request built from next/headers and a response that only collects Set-Cookie; route handlers made with lib/route.ts
// send what was collected (pack rules data.06, auth.02). Server components cannot set cookies: there it is dropped.
export const getSession = async () => {
  const headerList = await headers();
  const cookieStore = await cookies();
  const req = {
    headers: Object.fromEntries(headerList.entries()),
    cookies: Object.fromEntries(cookieStore.getAll().map((c) => [c.name, c.value])),
  };

  let setCookie: string[] = [];
  const res = {
    getHeader: (name: string) =>
      name.toLowerCase() === 'set-cookie' ? setCookie : undefined,
    setHeader: (name: string, value: string | string[]) => {
      if (name.toLowerCase() === 'set-cookie') {
        setCookie = Array.isArray(value) ? [...value] : [value];
      }
    },
  };

  const session = await getServerSession(req as any, res as any, getAuthOptions());

  addResponseCookies(setCookie);

  return session;
};
