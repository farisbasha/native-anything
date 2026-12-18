import env from '@/lib/env';
import Settings from './settings-page';

// pages/teams/[slug]/settings.tsx: `getServerSideProps` passed `env.teamFeatures` (server-only values); default layout.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <Settings teamFeatures={env.teamFeatures} />;
}
