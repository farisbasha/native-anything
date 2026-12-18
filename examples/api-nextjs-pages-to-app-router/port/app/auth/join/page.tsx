import type { Metadata } from 'next';

import env from '@/lib/env';
import { serverT } from '@/lib/i18n';
import { authProviderEnabled } from '@/lib/auth';
import { AuthLayout } from '@/components/layouts';
import Signup from './join-page';

// pages/auth/join.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('sign-up-title'),
});

export default function Page() {
  return (
    <AuthLayout heading="get-started" description="create-a-new-account">
      <Signup
        authProviders={authProviderEnabled()}
        recaptchaSiteKey={env.recaptcha.siteKey}
      />
    </AuthLayout>
  );
}
