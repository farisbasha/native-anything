import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getCsrfToken } from 'next-auth/react';

import env from '@/lib/env';
import { serverT } from '@/lib/i18n';
import { authProviderEnabled } from '@/lib/auth';
import { AuthLayout } from '@/components/layouts';
import Login from './login-page';

// pages/auth/login.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('login-title'),
});

export default async function Page() {
  // getCsrfToken(context) read the request's cookies; the same request headers, from next/headers (pack rule data.02)
  const csrfToken = await getCsrfToken({
    req: { headers: Object.fromEntries((await headers()).entries()) },
  });

  return (
    <AuthLayout heading="welcome-back" description="log-in-to-account">
      <Login
        csrfToken={csrfToken}
        authProviders={authProviderEnabled()}
        recaptchaSiteKey={env.recaptcha.siteKey}
      />
    </AuthLayout>
  );
}
