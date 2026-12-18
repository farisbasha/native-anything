import { Suspense } from 'react';

import AllTeams from './teams-page';

// pages/teams/index.tsx: `getStaticProps` loaded only translations (pack rule data.03); default layout (AccountLayout).
// Teams reads `?newTeam=` with useSearchParams, which a statically rendered route must wrap in Suspense.
export default function Page() {
  return (
    <Suspense>
      <AllTeams />
    </Suspense>
  );
}
