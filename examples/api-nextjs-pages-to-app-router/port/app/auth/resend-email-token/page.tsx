import type { Metadata } from 'next';

import { serverT } from '@/lib/i18n';
import { AuthLayout } from '@/components/layouts';
import VerifyAccount from './resend-email-token-page';

// pages/auth/resend-email-token.tsx: `getServerSideProps` (translations only, run per request) and `getLayout` (AuthLayout).
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('resend-token-title'),
});

export default function Page() {
  return (
    <AuthLayout heading="verify-your-account">
      <VerifyAccount />
    </AuthLayout>
  );
}
