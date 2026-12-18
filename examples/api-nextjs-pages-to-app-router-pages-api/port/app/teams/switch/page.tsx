import { getSessionInServerComponent } from '@/lib/session-app';
import { getTeams } from 'models/team';
import { AuthLayout } from '@/components/layouts';
import Organizations from './switch-page';

// pages/teams/switch.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout without heading) is
// rendered here.
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getSessionInServerComponent();

  // The original also ran `deleteCookie('pending-invite', { req, res })` here. A server component cannot change cookies
  // while it renders (Next.js throws), and nothing in the application ever sets that cookie, so the call is not ported.

  const teams = await getTeams(session?.user.id as string);

  return (
    <AuthLayout>
      <Organizations teams={JSON.parse(JSON.stringify(teams))} />
    </AuthLayout>
  );
}
