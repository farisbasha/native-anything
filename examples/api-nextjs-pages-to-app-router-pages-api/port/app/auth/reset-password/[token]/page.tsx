import { AuthLayout } from '@/components/layouts';
import ResetPasswordPage from './reset-password-page';

// pages/auth/reset-password/[token].tsx: `getServerSideProps` (translations only, run per request) and `getLayout` (AuthLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AuthLayout heading="reset-password" description="enter-new-password">
      <ResetPasswordPage />
    </AuthLayout>
  );
}
