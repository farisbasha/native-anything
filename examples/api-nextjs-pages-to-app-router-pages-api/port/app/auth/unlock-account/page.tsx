import { notFound, redirect } from 'next/navigation';

import {
  deleteVerificationToken,
  getVerificationToken,
  isVerificationTokenExpired,
} from 'models/verificationToken';
import { AuthLayout } from '@/components/layouts';
import { unlockAccount } from '@/lib/accountLock';
import { getUser } from 'models/user';
import UnlockAccount from './unlock-account-page';

// pages/auth/unlock-account.tsx: `getServerSideProps` became this server page; `getLayout` (AuthLayout) is rendered here.
export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // `context.query.token`, a search parameter (pack rule data.02)
  const { token } = (await searchParams) as { token: string };

  if (!token) {
    notFound();
  }

  const verificationToken = await getVerificationToken(token);

  if (!verificationToken) {
    return (
      <AuthLayout heading="unlock-account">
        <UnlockAccount
          error="The link is invalid or has already been used. Please contact support if you need further assistance."
          enableRequestNewToken={false}
          email={null}
          expiredToken={null}
        />
      </AuthLayout>
    );
  }

  const user = await getUser({ email: verificationToken.identifier });

  if (!user) {
    notFound();
  }

  if (isVerificationTokenExpired(verificationToken)) {
    return (
      <AuthLayout heading="unlock-account">
        <UnlockAccount
          error="The link has expired. Please request a new one if you still need to unlock your account."
          enableRequestNewToken={true}
          email={verificationToken.identifier}
          expiredToken={verificationToken.token}
        />
      </AuthLayout>
    );
  }

  await Promise.allSettled([
    unlockAccount(user),
    deleteVerificationToken(verificationToken.token),
  ]);

  redirect('/auth/login?success=account-unlocked');
}
