import fetcher from '@/lib/fetcher';
import type { Team } from '@prisma/client';
import { useParams } from 'next/navigation';
import useSWR from 'swr';
import type { ApiResponse } from 'types';

const useTeam = (slug?: string) => {
  // `router.query.slug` once `router.isReady`: the `[slug]` segment is known on the first render in the App Router
  // (pack rules nav.02, nav.04)
  const params = useParams<{ slug?: string }>();

  const teamSlug = slug || params?.slug || null;

  const { data, error, isLoading } = useSWR<ApiResponse<Team>>(
    teamSlug ? `/api/teams/${teamSlug}` : null,
    fetcher
  );

  return {
    isLoading,
    isError: error,
    team: data?.data,
  };
};

export default useTeam;
