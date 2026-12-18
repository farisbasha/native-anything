import { notFound } from 'next/navigation';

import env from '@/lib/env';
import TeamSSO from './sso-page';

// pages/teams/[slug]/sso.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  if (!env.teamFeatures.sso) {
    notFound();
  }

  const SPConfigURL = env.jackson.selfHosted
    ? `${env.jackson.externalUrl}/.well-known/saml-configuration`
    : '/well-known/saml-configuration';

  return <TeamSSO teamFeatures={env.teamFeatures} SPConfigURL={SPConfigURL} />;
}
