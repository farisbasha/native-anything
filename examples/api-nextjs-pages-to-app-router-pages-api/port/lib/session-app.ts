import { cookies, headers } from 'next/headers';

import { getSession } from './session';

// Server components (app/) have no `req`/`res`. The API routes stay in pages/api and keep the original's
// `getSession(req, res)`; this helper builds the request it reads from next/headers and a response that only takes
// Set-Cookie, which a server component cannot send, so the refreshed session cookie is dropped here (the API routes
// still send it). A separate file because `next/headers` may not be imported by a module that pages/api loads.
export const getSessionInServerComponent = async () => {
  const headerList = await headers();
  const cookieStore = await cookies();
  const req = {
    headers: Object.fromEntries(headerList.entries()),
    cookies: Object.fromEntries(
      cookieStore.getAll().map((c) => [c.name, c.value])
    ),
  };
  const res = {
    getHeader: () => undefined,
    setHeader: () => undefined,
  };

  return await getSession(req as any, res as any);
};
