import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getCsrfToken } from 'next-auth/react';

import { serverT } from '@/lib/i18n';
import { AuthLayout } from '@/components/layouts';
import Login from './magic-link-page';

// pages/auth/magic-link.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

// components/auth/MagicLink.tsx set this title with next/head (pack rule layout.05)
export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('magic-link-title'),
});

export default async function Page() {
  // getCsrfToken(context) read the request's cookies; the same request headers, from next/headers (pack rule data.02)
  const csrfToken = await getCsrfToken({
    req: { headers: Object.fromEntries((await headers()).entries()) },
  });

  return (
    <AuthLayout heading="welcome-back" description="log-in-to-account">
      <Login csrfToken={csrfToken} />
    </AuthLayout>
  );
}
