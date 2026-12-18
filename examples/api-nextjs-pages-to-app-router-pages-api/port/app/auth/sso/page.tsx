import type { Metadata } from 'next';

import env from '@/lib/env';
import { serverT } from '@/lib/i18n';
import { AuthLayout } from '@/components/layouts';
import SSO from './sso-page';

// pages/auth/sso/index.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('signin-with-saml-sso'),
});

export default function Page() {
  return (
    <AuthLayout
      heading="signin-with-saml-sso"
      description="desc-signin-with-saml-sso"
    >
      <SSO jacksonProductId={env.jackson.productId} />
    </AuthLayout>
  );
}
