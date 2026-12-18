import { AuthLayout } from '@/components/layouts';
import AcceptTeamInvitation from './invitation-page';

// pages/invitations/[token].tsx: `getServerSideProps` (translations only, run per request) and `getLayout` (AuthLayout
// without heading). Its next/head title depended on the invitation fetched in the browser, so it cannot be route
// metadata and is not set here.
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AuthLayout>
      <AcceptTeamInvitation />
    </AuthLayout>
  );
}
