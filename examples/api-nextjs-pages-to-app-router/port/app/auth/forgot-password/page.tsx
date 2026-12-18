import type { Metadata } from 'next';

import env from '@/lib/env';
import { serverT } from '@/lib/i18n';
import { AuthLayout } from '@/components/layouts';
import ForgotPassword from './forgot-password-page';

// pages/auth/forgot-password.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('forgot-password-title'),
});

export default function Page() {
  return (
    <AuthLayout heading="reset-password">
      <ForgotPassword recaptchaSiteKey={env.recaptcha.siteKey} />
    </AuthLayout>
  );
}
