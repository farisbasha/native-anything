import { notFound } from 'next/navigation';

import { getSessionInServerComponent } from '@/lib/session-app';
import { getUserBySession } from 'models/user';
import env from '@/lib/env';
import Account from './account-page';

// pages/settings/account.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getSessionInServerComponent();
  const user = await getUserBySession(session);

  if (!user) {
    notFound();
  }

  return (
    <Account
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      }}
      allowEmailChange={env.confirmEmail === false}
    />
  );
}
