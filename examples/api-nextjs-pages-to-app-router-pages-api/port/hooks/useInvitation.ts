import useSWR from 'swr';
import fetcher from '@/lib/fetcher';
import { useParams, useSearchParams } from 'next/navigation';
import type { ApiResponse } from 'types';
import { Invitation, Team } from '@prisma/client';

type Response = ApiResponse<Invitation & { team: Team }>;

const useInvitation = (token?: string) => {
  // `router.query.token` (once `router.isReady`) was the `[token]` segment on /invitations/[token] and the `?token=`
  // search parameter on /auth/login, /auth/join and /auth/magic-link: both, as `router.query` merged them
  // (pack rules nav.02, nav.03, nav.04)
  const params = useParams<{ token?: string }>();
  const searchParams = useSearchParams();

  const { data, error, isLoading } = useSWR<Response>(() => {
    const inviteToken = token || params?.token || searchParams?.get('token');
    return inviteToken ? `/api/invitations/${inviteToken}` : null;
  }, fetcher);

  return {
    isLoading,
    error,
    invitation: data?.data,
  };
};

export default useInvitation;
