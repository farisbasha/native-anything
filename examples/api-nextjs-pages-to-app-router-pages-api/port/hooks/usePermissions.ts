import fetcher from '@/lib/fetcher';
import type { Permission } from '@/lib/permissions';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import type { ApiResponse } from 'types';

const usePermissions = () => {
  // `router.query.slug` was the `[slug]` segment of /teams/[slug]/* (pack rule nav.02)
  const params = useParams<{ slug?: string }>();
  const [teamSlug, setTeamSlug] = useState<string | null>(null);

  const slug = params?.slug as string;

  useEffect(() => {
    if (slug) {
      setTeamSlug(slug);
    }
  }, [params, slug]);

  const { data, error, isLoading } = useSWR<ApiResponse<Permission[]>>(
    teamSlug ? `/api/teams/${teamSlug}/permissions` : null,
    fetcher
  );

  return {
    isLoading,
    isError: error,
    permissions: data?.data,
  };
};

export default usePermissions;
