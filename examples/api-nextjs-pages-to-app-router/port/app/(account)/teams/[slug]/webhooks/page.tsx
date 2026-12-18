import { notFound } from 'next/navigation';

import env from '@/lib/env';
import WebhookList from './webhooks-page';

// pages/teams/[slug]/webhooks.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  if (!env.teamFeatures.webhook) {
    notFound();
  }

  return <WebhookList teamFeatures={env.teamFeatures} />;
}
