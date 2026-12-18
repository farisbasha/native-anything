import { notFound } from 'next/navigation';

import env from '@/lib/env';
import APIKeys from './api-keys-page';

// pages/teams/[slug]/api-keys.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  if (!env.teamFeatures.apiKey) {
    notFound();
  }

  return <APIKeys teamFeatures={env.teamFeatures} />;
}
