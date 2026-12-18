import { notFound, redirect } from 'next/navigation';

import { updateUser } from 'models/user';
import {
  deleteVerificationToken,
  getVerificationToken,
} from 'models/verificationToken';

// pages/auth/verify-email-token.tsx: `getServerSideProps` became this server page; `getLayout` returned the page alone
// (no shell). Every path ends in a 404 or a redirect; the page itself rendered an empty fragment.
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
    redirect('/auth/login?error=token-not-found');
  }

  if (new Date() > verificationToken.expires) {
    redirect('/auth/resend-email-token?error=verify-account-expired');
  }

  await Promise.allSettled([
    updateUser({
      where: {
        email: verificationToken.identifier,
      },
      data: {
        emailVerified: new Date(),
      },
    }),

    deleteVerificationToken(verificationToken.token),
  ]);

  redirect('/auth/login?success=email-verified');
}
