import env from '@/lib/env';
import Security from './security-page';

// pages/settings/security.tsx: `getServerSideProps` passed `env.nextAuth.sessionStrategy` (server-only); default layout.
export const dynamic = 'force-dynamic';

export default function Page() {
  const { sessionStrategy } = env.nextAuth;

  return <Security sessionStrategy={sessionStrategy} />;
}
