'use client';

import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export default function SAMLIdPLogin() {
  // `router.query.code` once `router.isReady`: a search parameter, known on the first render (pack rules nav.03, nav.04).
  // A missing parameter was `undefined` in `router.query`; useSearchParams gives `null`.
  const searchParams = useSearchParams();
  const code = searchParams?.get('code') ?? undefined;

  useEffect(() => {
    signIn('boxyhq-idp', {
      callbackUrl: '/dashboard',
      code,
    });
  }, [code]);

  return null;
}
