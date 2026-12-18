import { notFound } from 'next/navigation';

import env from '@/lib/env';
import Payments from './billing-page';

// pages/teams/[slug]/billing.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  if (!env.teamFeatures.payments) {
    notFound();
  }

  return <Payments teamFeatures={env.teamFeatures} />;
}
