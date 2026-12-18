'use client';

import { Card } from '@/components/shared';
import { Error, Loading } from '@/components/shared';
import { TeamTab } from '@/components/team';
import useCanAccess from 'hooks/useCanAccess';
import useTeam from 'hooks/useTeam';
import { useTranslation } from 'react-i18next';
import dynamic from 'next/dynamic';
import type { TeamFeature } from 'types';

interface RetracedEventsBrowserProps {
  host: string;
  auditLogToken: string;
  header: string;
}

const RetracedEventsBrowser = dynamic<RetracedEventsBrowserProps>(
  () => import('@retracedhq/logs-viewer'),
  {
    ssr: false,
  }
);

// the props getServerSideProps returned (the original inferred them with inferSSRProps)
interface EventsProps {
  auditLogToken: string | null;
  retracedHost: string | null;
  error: { message: string } | null;
  teamFeatures: TeamFeature;
}

const Events = ({
  auditLogToken,
  retracedHost,
  error,
  teamFeatures,
}: EventsProps) => {
  const { t } = useTranslation('common');
  const { canAccess } = useCanAccess();
  const { isLoading, isError, team } = useTeam();

  if (isLoading) {
    return <Loading />;
  }

  if (isError || error) {
    return <Error message={isError?.message || error?.message} />;
  }

  if (!team) {
    return <Error message={t('team-not-found')} />;
  }

  return (
    <>
      <TeamTab activeTab="audit-logs" team={team} teamFeatures={teamFeatures} />
      <Card>
        <Card.Body>
          {canAccess('team_audit_log', ['read']) && auditLogToken && (
            <RetracedEventsBrowser
              host={`${retracedHost}/viewer/v1`}
              auditLogToken={auditLogToken}
              header={t('audit-logs')}
            />
          )}
        </Card.Body>
      </Card>
    </>
  );
};

export default Events;
