import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';

import env from '@/lib/env';
import { serverT } from '@/lib/i18n';
import Home from './home-page';

// pages/index.tsx: `getServerSideProps` (run per request) and `getLayout` returning the page alone (no shell).
export const dynamic = 'force-dynamic';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: serverT()('homepage-title'),
});

export default function Page() {
  // Redirect to login page if landing page is disabled (`redirect: { permanent: true }` was a 308)
  if (env.hideLandingPage) {
    permanentRedirect('/auth/login');
  }

  return <Home />;
}
