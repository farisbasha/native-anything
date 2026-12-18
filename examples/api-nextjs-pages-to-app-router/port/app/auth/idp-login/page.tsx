import { Suspense } from 'react';

import SAMLIdPLogin from './idp-login-page';

// pages/auth/idp-login.tsx: no data function (a static page) and `getLayout` returning the page alone (no shell).
// The view reads `?code=` with useSearchParams, which a statically rendered route must wrap in Suspense; the page
// rendered nothing (`null`) either way.
export default function Page() {
  return (
    <Suspense>
      <SAMLIdPLogin />
    </Suspense>
  );
}
