import { AuthLayout } from '@/components/layouts';

// pages/auth/verify-email.tsx: `getServerSideProps` (translations only, run per request) and `getLayout` (AuthLayout);
// the page itself rendered an empty fragment.
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AuthLayout heading="confirm-email" description="confirm-email-description">
      <></>
    </AuthLayout>
  );
}
