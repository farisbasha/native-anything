import { notFound } from 'next/navigation';

import env from '@/lib/env';
import { getViewerToken } from '@/lib/retraced';
import { getSessionInServerComponent } from '@/lib/session-app';
import { getTeamMember } from 'models/team';
import { throwIfNotAllowed } from 'models/user';
import Events from './audit-logs-page';

// pages/teams/[slug]/audit-logs.tsx: `getServerSideProps` became this server page; default layout (AccountLayout).
export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!env.teamFeatures.auditLog) {
    notFound();
  }

  // `context.query.slug` was the `[slug]` segment (pack rule data.02)
  const { slug } = await params;

  const session = await getSessionInServerComponent();
  const teamMember = await getTeamMember(session?.user.id as string, slug);

  let props: {
    error: { message: string } | null;
    auditLogToken: string | null;
    retracedHost: string | null;
  };

  try {
    throwIfNotAllowed(teamMember, 'team_audit_log', 'read');

    const auditLogToken = await getViewerToken(
      teamMember.team.id,
      session?.user.id as string
    );

    props = {
      error: null,
      auditLogToken: auditLogToken ?? '',
      retracedHost: env.retraced.url ?? '',
    };
  } catch (error: unknown) {
    const { message } = error as { message: string };
    props = {
      error: {
        message,
      },
      auditLogToken: null,
      retracedHost: null,
    };
  }

  return (
    <Events
      error={props.error}
      auditLogToken={props.auditLogToken}
      retracedHost={props.retracedHost}
      teamFeatures={env.teamFeatures}
    />
  );
}
