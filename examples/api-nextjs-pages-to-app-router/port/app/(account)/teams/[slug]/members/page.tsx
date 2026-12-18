import env from '@/lib/env';
import TeamMembers from './members-page';

// pages/teams/[slug]/members.tsx: `getServerSideProps` passed `env.teamFeatures` (server-only values) as props.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <TeamMembers teamFeatures={env.teamFeatures} />;
}
