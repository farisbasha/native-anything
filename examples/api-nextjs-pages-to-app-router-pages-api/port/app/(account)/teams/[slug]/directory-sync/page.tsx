import { notFound } from 'next/navigation';

import env from '@/lib/env';
import DirectorySync from './directory-sync-page';

// pages/teams/[slug]/directory-sync.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default function Page() {
  if (!env.teamFeatures.dsync) {
    notFound();
  }

  return <DirectorySync teamFeatures={env.teamFeatures} />;
}
